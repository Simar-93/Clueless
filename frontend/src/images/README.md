# Local cutout pipeline

Use `removeBackground(original)` before saving a garment. It implements the shared `RemoveBackground` contract and leaves the original Blob usable after either result. On failure, save the original with a null cutout and let the owner retry from Closet. For best results, ask for one garment laid flat on a neutral surface. Storage upload orchestration belongs to the Closet integration.

The function lazily starts a worker and queues one photo at a time. The worker decodes the original, runs U²-Net small at 320 × 320 with single-threaded ONNX Runtime WASM, and composites a soft PNG mask in the photo’s original aspect ratio. The cutout is capped at 2048 pixels on its longer edge. The original remains full resolution and unchanged. A warm worker can process a new local photo offline. A cold worker needs access to the same-origin app assets.

## Model asset and provenance

The app serves the bundled model from `public/models/u2netp.onnx`. It is a Clueless conversion of the original U²-Net small checkpoint linked by the authors. The [author confirms the released models share the Apache 2.0 license](https://github.com/xuebinqin/U-2-Net/issues/208). [License, attribution, conversion details, and checksums](../../public/models/U2NET-NOTICE.txt) accompany the model. The runtime carries its [MIT license](../../public/models/ONNXRUNTIME-LICENSE.txt).

The conversion exports only the primary mask, without retraining. ONNX Runtime CPU produced identical primary masks to the benchmark rembg export on all eight benchmark photos. The benchmark rembg binary has a separate, unverified conversion history and stays out of this build. The model authors trained on [DUTS](https://saliencydetection.net/duts/). The build includes the model and no training data.

Run `npm test` for deterministic pixel and worker contract checks. The production worker was tested in Chromium for a valid cutout, corrupt input, missing asset recovery, and a second inference with networking disabled. The integrated Closet was tested against local Supabase with the bundled model bytes and with the model request intentionally blocked.
