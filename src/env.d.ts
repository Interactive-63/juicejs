// The build-time flag that development warnings sit behind. A consumer's bundler replaces it.
declare const process: { env: { NODE_ENV?: string } }
