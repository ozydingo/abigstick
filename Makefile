build:
	npm run build

publish: build
	npx firebase deploy --only hosting --account=ozydingo@gmail.com

server:
	npm run dev
