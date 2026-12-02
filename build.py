import pathlib
s = pathlib.Path('src')
head = (s/'head.html').read_text().replace('/*__CSS__*/', (s/'style.css').read_text())
html = head + (s/'body.html').read_text() + '\n<script>\n' + (s/'app.js').read_text() + '\n</script>\n</body>\n</html>\n'
pathlib.Path('index.html').write_text(html)
print(len(html))
