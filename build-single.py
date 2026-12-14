# Собирает весь сайт в один файл index.html (CSS и JS внутри).
# Исходники: src/index.html (шаблон страницы), css/style.css, js/*.js
# Запуск из корня репозитория: python3 tools/build-single.py . index.html
import sys, re, pathlib
root = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
html = (root / 'src/index.html').read_text()
css = (root / 'css/style.css').read_text()
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '</style>')
html = re.sub(r'<link rel="manifest"[^>]*>\n?', '', html)
html = re.sub(r'<link rel="icon"[^>]*>\n?', '', html)
for n in ['data', 'i18n', 'logic', 'app']:
    js = (root / f'js/{n}.js').read_text()
    html = html.replace(f'<script src="js/{n}.js"></script>', '<script>\n' + js + '</script>')
out.write_text(html)
print(out, len(html))
