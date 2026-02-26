import asyncio
import os
import base64
import time
from playwright.async_api import async_playwright
import capsolver

# ВАЖНО: твой ключ CapSolver
capsolver.api_key = "CAP-DD66921AE8117540A6A2CEF2D4421848C963160422087F20785C40288D5887DC"

# URL страницы, где нужно вводить капчу. Замени на нужный.
TARGET_URL = "https://service2.diplo.de/..." 

async def solve_image_captcha(page):
    """Находит картинку капчи, скачивает её и отправляет в CapSolver."""
    print("⏳ Решаем капчу...")
    
    # 1. Ждём появления картинки (замени селектор на актуальный для diplo.de)
    # Обычно это тег <img> внутри блока с капчей.
    # Пример: '#captcha-image' или 'img[src*="captcha"]'
    captcha_selector = 'captcha-image-selector-here' # УКАЖИ ПРАВИЛЬНЫЙ СЕЛЕКТОР!
    
    try:
        await page.wait_for_selector(captcha_selector, timeout=5000)
    except Exception as e:
         print(f"❌ Капча не найдена по селектору: {captcha_selector}. Ошибка: {e}")
         return None

    # 2. Делаем скриншот элемента капчи
    captcha_element = page.locator(captcha_selector)
    screenshot_bytes = await captcha_element.screenshot()

    # 3. Переводим в base64 (требование API CapSolver)
    base64_image = base64.b64encode(screenshot_bytes).decode('utf-8')

    # 4. Отправляем в CapSolver
    try:
        solution = capsolver.solve({
            "type": "ImageToTextTask",
            "module": "common", # 'common' подходит для обычных текстовых капч
            "body": base64_image
        })
        
        captcha_text = solution.get("text")
        print(f"✅ Капча решена: {captcha_text}")
        return captcha_text
        
    except Exception as e:
        print(f"❌ Ошибка решения капчи через API: {e}")
        return None

async def main():
    print("🚀 Запуск бота...")
    
    async with async_playwright() as p:
        # headless=False чтобы видеть, что происходит.
        # Для сервера ставится True.
        browser = await p.chromium.launch(headless=False) 
        context = await browser.new_context()
        page = await context.new_page()

        print(f"🌐 Переход на: {TARGET_URL}")
        await page.goto(TARGET_URL)
        
        # === ЛОГИКА БОТА ===
        # Здесь бот должен дойти до страницы с капчей
        # (Например, кликнуть 'Продолжить', выбрать категорию и т.д.)
        # ... твой код навигации ...
        
        
        # --- БЛОК КАРТИНКИ КАПЧИ ---
        # Предполагается, что мы сейчас на странице с картинкой капчи.
        
        solved_text = await solve_image_captcha(page)
        
        if solved_text:
            # 5. Вводим текст капчи в нужное поле
            # Замени селектор на актуальный!
            input_selector = 'input-captcha-selector-here' 
            
            try:
                await page.fill(input_selector, solved_text)
                print("⌨️  Текст капчи введён.")
                
                # 6. Кликаем кнопку 'Отправить'
                # submit_selector = 'button-submit-selector-here'
                # await page.click(submit_selector)
                # print("Кнопка нажата.")
                
            except Exception as e:
                print(f"❌ Ошибка ввода капчи: {e}")
        else:
             print("⚠️ Не удалось получить решение капчи. Попробуем снова позже.")
             

        # Ждём немного, чтобы было видно результат, прежде чем закрыть
        await asyncio.sleep(5) 
        await browser.close()
        print("🛑 Бот завершил работу.")

if __name__ == "__main__":
    asyncio.run(main())
