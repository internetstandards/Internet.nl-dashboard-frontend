docker_image_name = internetstandards/dashboard-static

.PHONY: run run-internetnl run-acc-internetnl

all: lint audit test

setup: node_modules/.modules.yaml

lint:
	pnpm run lint

audit:
	pnpm audit

test:
	pnpm run test:unit --run

setup-e2e: setup
	pnpm run setup:e2e

test-e2e:
	pnpm run test:e2e

node_modules/.modules.yaml: package.json pnpm-lock.yaml
	pnpm install --frozen-lockfile

run: setup
	pnpm run dev --host 0.0.0.0

run-internetnl: setup
	VITE_VUE_APP_DJANGO_PATH= DASHBOARD_BACKEND_PROXY=https://dashboard.internet.nl pnpm run dev --host localhost --strictPort

run-acc-internetnl: setup
	VITE_VUE_APP_DJANGO_PATH= DASHBOARD_BACKEND_PROXY=https://acc.dashboard.internet.nl pnpm run dev --host localhost --strictPort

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
