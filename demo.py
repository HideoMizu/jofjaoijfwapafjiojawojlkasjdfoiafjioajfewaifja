from pathlib import Path
import base64
p=Path('public')
app=(p/'app.js').read_text().split('\n',1)[1].replace('const offline=false','const offline=true')
core=(p/'core.js').read_text().replace('export ','')
logo='data:image/png;base64,'+base64.b64encode((p/'icon.png').read_bytes()).decode()
s=(p/'index.html').read_text().replace('<link rel="manifest" href="manifest.webmanifest">','').replace('<link rel="stylesheet" href="style.css?v=1321">','<style>'+(p/'style.css').read_text()+'</style>').replace('<script type="module" src="app.js?v=1321"></script>','<script type="module">'+core+'\n'+app+'</script>').replace('icon.png',logo)
Path('Bombers-v13.html').write_text(s)
