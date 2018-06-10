PDF=./node_modules/.bin/puppeteer-pdf
TOC=./node_modules/.bin/markdown-toc

pdf:
	make toc
	make html
	make fix-github-styling
	make merge
	make html-to-pdf

html:
	grip AsyncMachine-The-Definitive-Guide.md --export tmp/content.html
	grip _Sidebar.md --export tmp/toc.html

merge:
	node scripts/merge.js

fix-github-styling:
	node scripts/fix-github-styling tmp/content.html
	node scripts/fix-github-styling tmp/toc.html

html-to-pdf:
	$(PDF) tmp/full.html \
		--path AsyncMachine-The-Definitive-Guide.pdf \
		--marginTop 50px \
		--marginBottom 50px \
		--marginLeft 50px \
		--marginRight 50px \

toc:
	$(TOC) AsyncMachine-The-Definitive-Guide.md > _Sidebar.md
