# TU40M 固件与 USB DFU 升级流程

## 固件样本

| 项目 | 值 |
| --- | --- |
| 型号 | TU40M |
| 版本 | 3.4.8 |
| 厂商清单日期 | 2026-09-20 |
| 构建标识 | `b65f11c9` |
| 文件 | [TU40M_3_4_8_b65f11c9_260920.tu](../firmware/TU40M/3.4.8/TU40M_3_4_8_b65f11c9_260920.tu) |
| 长度 | 209,920 字节（205 KiB） |
| SHA-256 | `2b3d334a7fdce734a70ffb97b5f70f2adf9dd6b3f4e1c16c8b1d1498daecaea2` |

样本来自 TuStation 的官方公开下载，仓库中的文件是浏览器下载的原件。已核对长度和 SHA-256，哈希与厂商清单相符。仓库的 MIT 许可证适用于本项目源码，厂商固件的许可由 TuStation 决定。

[厂商固件清单](https://wiki.tustation.cn:313/firmware/manifest.json) · [原始下载](https://wiki.tustation.cn:313/firmware/TU40M/3.4.8/TU40M_3_4_8_b65f11c9_260920.tu)

## 真机识别与日志

- 普通运行模式是 `TU42M Keyboard`（`5455:4267`），配置页通过 WebHID 通信。
- 升级模式是 `TUKeyboard Firmware Update`（`0483:DF13`）。macOS 读到接口 0 的类别、子类别和协议为 `FE:01:02`，额外端点数为 0，符合 USB DFU 升级模式。
- TuDriver Web 从设备序列号识别型号，并从 USB 设备版本字段取得 Bootloader 版本。观察到的日志显示 TU40M，Bootloader 2.0.0，固件下载并通过校验，传输到 100%，耗时约 39 秒。此次记录没有核验重新枚举后的运行固件版本。

[USB DFU 1.1 规范](https://www.usb.org/sites/default/files/DFU_1.1.pdf)

## WebUSB 请求与擦写顺序

以下流程来自厂商页面代码。控制请求的类型是 `class`，接收方是 `interface`，`wIndex=0`。

| 请求 | 方向 | bRequest | wValue | 数据 |
| --- | --- | --- | --- | --- |
| DFU_DNLOAD（操作命令） | 主机到设备 | 1 | 0 | 操作码 1 字节，随后是 4 字节小端地址 |
| DFU_DNLOAD（固件数据） | 主机到设备 | 1 | 2 | 连续的 64 字节原始文件数据 |
| DFU_GETSTATUS | 设备到主机 | 3 | 0 | 6 字节状态 |
| DFU_ABORT | 主机到设备 | 6 | 0 | 空 |

1. 网页打开升级设备，必要时选择 USB 配置 1，再占用接口 0。在线文件须非空、按 64 字节对齐，并与清单中的 SHA-256 一致。
2. Bootloader 2.0.0 路径从 `0x3C00` 起，每 1 KiB 发送一次操作码 `0x41` 的擦除命令，然后轮询状态。
3. 每个 64 字节块先发送操作码 `0x21`，用 `0x3C00 + 文件偏移` 设置地址，轮询状态，再以 `wValue=2` 发送数据并再次轮询。
4. 代码还包含 Bootloader 2.0.1 的分支。文件长度按 1 KiB 对齐时，先用 `0x42` 设置起点，再连续发送每 1 KiB 对应的 16 个数据块，每组后轮询。该分支来自源码观察，未在此次真机日志中验证。
5. 轮询中，页面对状态字节（偏移 4）的值 3、4 继续等待，对值 10 抛错，超时为 30 秒。传输完成后发 `DFU_ABORT` 并提示重新插拔。DFU 1.1 定义的下载收尾使用零长度 `DFU_DNLOAD`，而这里记录的是厂商页面采用的方式。

[TuDriver Web 升级模块](https://wiki.tustation.cn:313/assets/FirmwareUpdate-DvDrZfSS.js)

## 文件格式与自制固件

样本没有 `DfuSe` 文件头或标准 DFU 文件尾标记，起始字节也不像可直接识别的 Cortex-M 向量表。文件的字节熵约为 7.999 bit/byte。这些观察只能说明尚未识别其内部表示，无法判断是加密、压缩还是其他封装。

网页把原始字节送给 Bootloader。`0x3C00` 是网页传给 Bootloader 的地址，其是否对应 MCU Flash 的物理偏移、是否等于应用链接地址，以及 Bootloader 是否接受自编译的裸二进制，均未验证。自制固件还需要明确 PCB 版本、主控、矩阵及 RGB 引脚、无线模块接口和可恢复的烧录路径。

## Configurator implementation

The Settings page provides an experimental WebUSB updater for the bundled 3.4.8 image. It requires manual DFU entry, the exact recorded USB product and interface, Bootloader 2.0.0 and an explicit TU40M token in the USB serial. The vendor serial decoder is not yet understood; encoded identifiers are deliberately rejected until verified. The updater checks the pinned image size and SHA-256 before erase, follows the recorded 2.0.0 sequence, and requires manual replug and firmware version verification. No automatic reboot command, arbitrary binary upload, or 2.0.1 path is enabled. Browser and hardware tests are still required.
