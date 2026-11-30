# 测试说明

本目录保存公共版的测试脚本与报告。

## 文件

- `config-gen.test.js` — 配置生成测试（T1–T14）+ 与基线版本的归一化回归对照。不需要内核，Node.js 直接跑。
- `kernel.test.js` — 真 Mihomo 内核测试（K1–K6）。需要一个 Mihomo 二进制与 geodata 文件（geosite.dat / geoip.metadb / Country.mmdb）。
- `test-report.md` — 本次发布的完整测试报告（方法、环境、逐项结果、未测试项）。
- `change-report.md` — 公共版相对基线版本的修改对照报告。
- `risk-list.md` — 风险与待确认清单（R1 大小写问题已于 v1.0.1 修复，R2 许可证已于 2026-12-01 定版为 MIT，均保留作记录）。

## 运行

```bash
# 配置生成测试（在仓库根目录执行）
node tests/config-gen.test.js

# 真内核测试（两个版本各跑一次）
GEODIR=/path/to/geodata node tests/kernel.test.js /path/to/mihomo-v1.19.34
GEODIR=/path/to/geodata node tests/kernel.test.js /path/to/mihomo-v1.18.7
```

`kernel.test.js` 还需要 Python 3 + PyYAML（仅用于把生成配置转成 YAML 喂给内核）。

## 测试方法说明（重要）

- 内核测试中的节点全部是**本机假代理**（http 型节点指向本机假代理服务，或指向已关闭端口模拟死亡节点），只验证配置加载、分组构成、健康检查与故障转移行为，**不等于**真实机场节点与真实网络出口测试。
- 故障转移用例会把生成配置里的测速地址临时改成本机可达的等价地址（仅测试副本，脚本本体不动）：库存测速地址是 https，经假代理无法完成 TLS，不改的话健康节点会被误判死亡。
- 配置生成测试中需要填名单/改开关的用例（T9、T11、T12），采用对脚本源码做定点字符串替换生成测试副本的方式，脚本本体不预留测试后门。
