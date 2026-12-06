build:
	npm run build

publish: build
	gcloud storage rsync dist/ gs://www.abigstick.com --account=ozydingo@gmail.com \
		--recursive --delete-unmatched-destination-objects --skip-if-dest-has-newer-mtime

server:
	npm run dev
