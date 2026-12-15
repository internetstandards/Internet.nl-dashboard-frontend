docker_image_name = ghcr.io/internetstandards/dashboard-static

all: lint audit test

setup: node_modules/.modules.yaml

lint:
	pnpm run lint

audit:
	pnpm audit

test: setup
	pnpm run test:unit --run

node_modules/.modules.yaml: package.json pnpm-lock.yaml pnpm-workspace.yaml
	pnpm install --frozen-lockfile

run: setup
	pnpm run dev --host 0.0.0.0

run-internetnl: setup
	@echo "Using the live Internet.nl dashboard. Changes affect production data."
	VITE_VUE_APP_DJANGO_PATH= INTERNETNL_API=https://dashboard.internet.nl pnpm run dev --host 127.0.0.1

# This option takes the env.deploy file and applies it during build.
build: setup
	pnpm run build --mode deploy

build-local: setup
	pnpm run build --mode development

pull_image:
	# optimize build by caching previously build image
	-docker pull ${docker_image_name}

# do not build and push on arm due to incompatible architectures
push_image:
	docker push ${docker_image_name}

image build_image:
	docker buildx build --platform linux/amd64 --tag ${docker_image_name} .


promote_staging_to_live:
	docker pull ${docker_image_name}:latest
	docker tag ${docker_image_name}:latest ${docker_image_name}:live
	docker push ${docker_image_name}:live
