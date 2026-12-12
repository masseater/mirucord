# gateway

The dfx Discord Gateway connection running on Fly.io.
It turns received events into jobs and POSTs them, signed, to the web app's `/api/gateway`.
The image is built and pushed with the GitHub runner's Docker (`build: { remote: false }`), not on Fly's Depot remote builder. The image is only the bundle on `node:*-slim`, and a Depot builder that never becomes active fails every deploy until Fly recovers it.
