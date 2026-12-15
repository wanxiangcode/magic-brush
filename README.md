# 神笔马良 Magic Brush

给小朋友玩的 AI 涂鸦游戏：随手画一样东西，神笔认出它是什么，它就变成彩色的样子活过来——小车会自己开、云会下雨、小鱼在池塘里游，每样东西还会加入背景音乐一起演奏。

在浏览器里就能玩，电脑、手机、iPad 都可以，不用安装，不用登录。

## 怎么玩

- **画**：用「神笔」在画布上随手画，松手后神笔会认出你画的东西，把它变活。
- **点**：点一下东西，它会跳、会叫、会按喇叭；点云会下雨。
- **扔**：按住一个东西拖动再松手，可以把它扔出去。
- **擦**：右上角「橡皮」可以擦掉东西；「清空」把画面全部清掉。
- **写数字**：写 1 到 9，数字会活过来数数。
- **圣诞礼物包**：左上角的礼物按钮，点一下，神笔帮你画圣诞老人、驯鹿、雪人、圣诞树等。

能认出 345 种日常东西（汽车、动物、水果、房子、乐器……），还认得小猪佩奇和数字 1–9。其中常见的五十多种有专门的彩色造型，其他的会把你画的线条变成彩色，按东西本来的颜色上色。

## 在自己电脑上运行

需要装 Python 3。在项目目录里运行：

```bash
python -m http.server 5178
```

然后用浏览器打开 http://localhost:5178 。不能直接双击 `index.html` 打开，模型必须通过 http 加载。

第一次打开会下载约 11MB 的识别模型，之后会缓存，再打开就很快。

## 部署

整个项目是纯静态网页，没有构建步骤，把仓库根目录原样放到任何静态网站托管上即可（现在用的是 Cloudflare，连 GitHub 仓库自动部署）。`_headers` 给模型和运行库设置了缓存。

## 发布到 B站 Toy

1. 运行 `python tools/build_toy.py`，生成 `dist/magic-brush-toy.zip`。
2. 在 B站 Toy 发布平台上传这个 zip。建议第一次选「链接访问」，用手机 B站 App 测试没问题后再改成公开。
3. 分类选「互动玩法」，不要选「游戏」（选「游戏」后未成年人无法游玩）。

在 B站 Toy 里，圣诞礼物包需要关注 UP 主才能解锁；画画本身始终免费。其他地方打开不受影响。

## 用到的开源资源

- 识别模型：[Xenova/quickdraw-mobilevit-small](https://huggingface.co/Xenova/quickdraw-mobilevit-small)（基于 Google QuickDraw 数据集）
- 数字识别：ONNX Model Zoo 的 MNIST 模型，Apache-2.0（见 `models/mnist-12.NOTICE.txt`）
- 运行库：[onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.20.1，MIT
- 圣诞图标：[Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji)，MIT（见 `assets/xmas/LICENSE.txt`）

所有声音都是浏览器实时合成的，没有用任何音频文件。
