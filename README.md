# TU40M 键盘配置页

这是基于桌面浏览器 WebHID 的独立配置工具，适用于以 USB 设备名 TU42M Keyboard 枚举、VID/PID 为 `5455:4267` 的设备。源码以 MIT 许可证发布。

## 启动

在本目录执行：

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

用桌面 Chrome 或 Edge 打开 `http://localhost:8765`。关闭其他键盘配置页，用 USB 连接键盘，然后点击「连接键盘」并选择设备。页面会读取配列类型和第一套配列。切换配列会重新读取该槽。修改前可以导出备份；导入只更新当前槽的草稿。点击「写入键盘」会覆盖当前槽的四层内容，随后回读比对。配置页无需账户或外部服务。

页面以电气矩阵坐标和 TuStation 十六进制键码显示数据。首版的操作范围为键位和旋钮，不含灯效、蓝牙配对、宏编辑或固件升级。

## 协议记录

- WebHID 过滤 VID/PID `5455:4267`，Usage Page/Usage 为 `FF00:00`。
- 请求为 Report ID 1，响应为 Report ID 2。WebHID 将 Report ID 作为独立字段传递。发送的数据为 63 字节，前三字节依次是命令号、分包字段、有效载荷长度，后面最多 60 字节的有效载荷。
- 单包的分包字段为 1。多包的高半字节为从 0 起算的包索引，低半字节为总包数。
- `0x27` 读取物理配列类型。返回首字节依次映射 General42、Planck46、Planck47、Planck48。
- 四个配列槽的读请求依次为 `01 15 16 17`，响应命令依次为 `40 41 42 43`，写请求依次为 `03 18 19 1A`。命令号均为十六进制。
- 配列预期为 432 字节，由 216 个小端 16 位键码组成。先存储 4 层 × 4 行 × 12 列矩阵，再存储 4 层 × 2 个旋钮 × 3 个方向。写入后以回读结果核对内容。
- 协议依据来自 [TuDriver 主程序](https://wiki.tustation.cn:313/assets/index-DshTKf7f.js)、[键位编辑器](https://wiki.tustation.cn:313/assets/KeyMapEditor-CxwaVsuk.js) 和 [TU40M 型号定义](https://wiki.tustation.cn:313/factory/Keyboard/TU40M.json)。

已通过 JavaScript 语法检查和模拟 HID 分包、重组、回读测试。通过 macOS IOHID 在真机上验证了配列类型和四个配列槽的读取。实测配列类型为 General42，每个槽返回 8 个分包，共 432 字节。浏览器授权和真机写入尚未验证。
