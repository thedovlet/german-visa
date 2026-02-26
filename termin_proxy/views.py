from django.http import HttpResponse
from django.views import View
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import concurrent.futures

# Execution in a separate thread to avoid greenlet/django conflicts
def execute_playwright_request(url, method, data, cookies):
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=['--no-sandbox', '--disable-setuid-sandbox']
        )
        context = browser.new_context(
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            viewport={'width': 1280, 'height': 800}
        )
        
        if cookies:
            try:
                # Filter cookies to be safe
                safe_cookies = []
                for c in cookies:
                    # ensure strict types
                    safe_c = {k: v for k,v in c.items() if k in ['name', 'value', 'domain', 'path', 'expires', 'httpOnly', 'secure', 'sameSite']}
                    safe_cookies.append(safe_c)
                context.add_cookies(safe_cookies)
            except Exception:
                pass

        page = context.new_page()
        
        result = {}
        try:
            response = None
            if method == 'GET':
                response = page.goto(url, timeout=45000, wait_until='domcontentloaded')
            elif method == 'POST':
                # Use context request for POST
                response = context.request.post(url, form=data)
            
            if response:
                if method == 'GET':
                     result['content'] = page.content()
                     # page.goto returns a proper Response object
                     result['status'] = response.status
                     result['headers'] = response.headers
                else:
                     # APIResponse
                     result['content'] = response.body()
                     result['status'] = response.status
                     result['headers'] = response.headers
            
            # Extract cookies
            result['cookies'] = []
            for c in context.cookies():
                 result['cookies'].append({
                    'name': c['name'],
                    'value': c['value'],
                    'domain': c['domain'],
                    'path': c['path'],
                    'expires': c.get('expires', -1),
                    'httpOnly': c.get('httpOnly', False),
                    'secure': c.get('secure', False),
                    'sameSite': c.get('sameSite', 'None')
                 })
            
        except Exception as e:
            result['error'] = str(e)
        finally:
            browser.close()
            
        return result

class ProxyView(View):
    target_url = "https://service2.diplo.de"
    
    def dispatch(self, request, path, *args, **kwargs):
        self.path = path
        return super().dispatch(request, path, *args, **kwargs)

    def get(self, request, path):
        return self._handle_request(request, "GET")

    def post(self, request, path):
        return self._handle_request(request, "POST")

    def _handle_request(self, request, method):
        url = f"{self.target_url}/{self.path}"
        if method == 'GET':
            params = request.GET.urlencode()
            if params:
                url = f"{url}?{params}"
        
        # Prepare data for thread
        data = {k: v for k, v in request.POST.items()} if method == 'POST' else None
        
        # Get cookies from session (DB access happens here, safely in main thread)
        request_cookies = request.session.get('upstream_cookies', [])
        
        # Run Playwright in a separate thread
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(execute_playwright_request, url, method, data, request_cookies)
            result = future.result()
            
        if 'error' in result:
             return HttpResponse(f"Upstream error: {result['error']}", status=502)
        
        # Update session (DB access happens here, safely in main thread)
        request.session['upstream_cookies'] = result.get('cookies', [])
        
        content = result.get('content', b'')
        headers = result.get('headers', {})
        status = result.get('status', 200)

        if 'text/html' in headers.get('content-type', '') or (method=='GET'):
             if isinstance(content, bytes):
                 content = content.decode('utf-8', errors='replace')
             content = self._rewrite_content(content, url)
        
        response = HttpResponse(content, status=status)
        for k, v in headers.items():
            if k.lower() not in ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'content-security-policy']:
                response[k] = v
        
        return response

    def _rewrite_content(self, content, base_url):
        soup = BeautifulSoup(content, 'html.parser')
        
        # Inject script
        body = soup.find('body')
        if body:
            script_tag = soup.new_tag("script", src="/static/overlay.js")
            css_tag = soup.new_tag("link", rel="stylesheet", href="/static/overlay.css")
            body.append(script_tag)
            body.append(css_tag)
            
        # Basic link rewriting to keep user in proxy
        for tag in soup.find_all(['a', 'form'], href=True):
            if 'href' in tag.attrs:
                href = tag['href']
                if self.target_url in href:
                    tag['href'] = href.replace(self.target_url, "")
        
        for tag in soup.find_all(['form'], action=True):
             if 'action' in tag.attrs:
                action = tag['action']
                if self.target_url in action:
                    tag['action'] = action.replace(self.target_url, "")

        return str(soup)

    def _rewrite_content(self, content, base_url):
        soup = BeautifulSoup(content, 'html.parser')
        
        # Inject script
        body = soup.find('body')
        if body:
            script_tag = soup.new_tag("script", src="/static/overlay.js")
            css_tag = soup.new_tag("link", rel="stylesheet", href="/static/overlay.css")
            body.append(script_tag)
            body.append(css_tag)
            
        # Basic link rewriting to keep user in proxy
        for tag in soup.find_all(['a', 'form'], href=True):
            if 'href' in tag.attrs:
                href = tag['href']
                if self.target_url in href:
                    tag['href'] = href.replace(self.target_url, "")
        
        for tag in soup.find_all(['form'], action=True):
             if 'action' in tag.attrs:
                action = tag['action']
                if self.target_url in action:
                    tag['action'] = action.replace(self.target_url, "")

        return str(soup)
