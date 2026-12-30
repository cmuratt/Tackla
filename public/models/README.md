Models used by the image tools. They run entirely in the browser.

- `realesr-general-x4v3.onnx`: Real-ESRGAN, https://github.com/xinntao/Real-ESRGAN, BSD-3-Clause, Copyright (c) 2021 Xintao Wang
- `modnet-fp16.onnx`: MODNet, https://github.com/ZHKKKe/MODNet, Apache-2.0 (ONNX: https://huggingface.co/Xenova/modnet)
- `isnet-general-q8.onnx`: IS-Net (DIS), https://github.com/xuebinqin/DIS, Apache-2.0 (ONNX: https://huggingface.co/imgly/isnet-general-onnx, weights stored as 8-bit)
- `whisper-small/`: Whisper small, https://github.com/openai/whisper, MIT, Copyright (c) 2022 OpenAI (ONNX: https://huggingface.co/onnx-community/whisper-small, 8-bit weights; the decoder file is split in two because GitHub does not accept files over 100 MB)
- `migan-pipeline-v2.onnx`: MI-GAN, https://github.com/Picsart-AI-Research/MI-GAN, MIT, Copyright (c) 2024 Picsart AI Research (PAIR)
