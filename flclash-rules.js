// ============================================================
// FlClash 通用规则脚本（公共版 v1.0.5）
// ============================================================
// 这是一份 FlClash 扩展脚本：粘贴到订阅的「扩展 → 脚本」里，
// 它不改订阅文件本身，只替换策略组和规则。订阅更新（换节点）
// 不会冲掉这套规则，脚本每次都会按节点名自动重新分类。
//
// 用法：
//   1. FlClash → 配置 → 点你的订阅卡片 → 扩展 → 切到「脚本」；
//   2. 把本文件全部内容粘贴进去 → 保存 → 重新启用该订阅；
//   3. 普通用户只需要改下面「用户配置区」里的少量选项，其余
//      内部逻辑不需要动。想恢复原样：删掉脚本内容保存即可。
//
// 它做什么：
// - 按节点名自动分地区：34 个地区，每个地区一个「快速」组
//   （智能选组）和一个「纯净」组（故障转移、选中即粘住）。
// - 按名字里的关键词识别住宅（家宽）节点，组成「🏠 纯净
//   家宽」池：对 IP 干净度和稳定性要求高的业务（国外 AI、
//   金融支付、流媒体解锁、国外学校）默认走它。
// - 可选的「自有节点」层：你自己搭的节点填进顶部名单后，
//   组成最高信任的「🔐 自有节点」组，严格业务默认先走它，
//   整组挂掉自动回落纯净家宽（经「🔐 自有优先」包装层）。
// - 「🛡️ 人机验证」组单独说明：验证组件域名只走自有节点
//   （没填自有节点时直连），不再回落住宅池——住宅池节点
//   质量参差时，验证组件经常加载失败（v1.0.4 起）。
// - 业务分组：国外AI / 国内AI / 奈飞 / 流媒体 / 金融支付 /
//   油管 / 音乐 / 社交 / 谷歌 / 微软 / 苹果 / 学校 / 开发 /
//   游戏 / 国外网站 / 国内网站，各组都可在 FlClash 里手动
//   切换成员，默认出口已按「宽松业务走速度、严格业务走
//   干净稳定」的原则排好。
// - 内置防泄漏 DNS（fake-ip + 国内外分流解析 + IPv6 收编），
//   以及每日自动更新的远程规则集（广告 / 追踪 / AI / 加密
//   货币等）。不习惯内置 DNS 可以关掉「启用增强DNS」，
//   脚本会完整保留订阅原来的 DNS 与 IPv6 设置。
//
// 三种订阅下发方式都支持：
//   ① 节点直接写在订阅里（内联）；② 订阅用 proxy-providers
//   （代理集）下发；③ 两者混合。脚本自动判断，不需要设置。
//
// 已知限制（先说清，不藏着）：
//   1. 纯代理集模式下，68 个地区组会全部建成，多数可能为
//      空——空组可正常加载，不影响默认路由，只是列表长。
//   2. 纯代理集模式下没有家宽节点时，「🏠 纯净家宽」不会像
//      内联模式那样自动拿其他节点顶替（会保持为空）；此时
//      若自有名单也为空，严格业务组需要在 FlClash 里手动
//      选一个出口。
//   3. 纯代理集模式下，名字里没有任何地区信号的节点不会
//      进「🌐 其他地区 / 🌐 其他纯净」，只进汇总组。
//   4. 订阅只剩说明节点（官网/到期提醒这类假节点）时，脚本
//      有兜底保证配置能加载，但说明节点本身不能代理上网，
//      这时请先处理订阅本身（续费/更新）。
//   5. 地区与家宽属性都是按节点名关键词判断的，不保证与
//      实际出口属性完全一致；识别不对时优先给节点改名，
//      或调整顶部「家宽关键词」。
//   6. 故障转移由健康检查驱动：硬故障（连接被拒）通常数
//      秒内切换，黑洞型故障（丢包无回应）取决于超时与失
//      败次数、可能十几秒，不是所有故障都能瞬间切换。
//   7. 本脚本在 Mihomo 内核 v1.19.34 与 v1.18.7 上通过了
//      分组构成、故障转移与健康检查测试；尚未做 FlClash
//      真机与真实机场节点的完整验证（见仓库 tests 目录）。
//
// 版本记录：
//   v1.0.3（2026-12-01）修复自有层嵌套 fallback 不回切：
//   自有层各组（自有节点、自有优先、自有·<地区>子组与
//   自有·<地区>优先包装组）改用自有层专用参数（仅 lazy
//   改为 false、健康检查常开）。旧版子组在无流量时不做
//   健康检查，优先组拿不到子组存活证据，会停在自有节点
//   不回切；改后子组恢复时优先组会自动切回。除自有层
//   组的 lazy 字段外，生成结果与 v1.0.1 逐项一致。
//   v1.0.1（2026-11-30）修复 R1：下发内核的 filter /
//   exclude-filter 统一补 (?i) 前缀——JS 正则经 .source 序列
//   化时 i 标志丢失、内核编译 filter 大小写敏感，英文代码名
//   节点（JP-01 等）在 Provider / 混合下发时进不了地区组的
//   问题已修复。除 filter 字符串外生成结果与 v1.0.0 一致。
//   v1.0.0（2026-11-28）公共版首发。技术逻辑与作者自用版
//   v5.4 一致（混合下发方案 C、退化兜底、IPv6 与增强 DNS
//   联动、自有节点信任分层均完整保留），仅移除个人配置、
//   改为空白配置项并重写说明文字。
// ============================================================

// ---------- 用户配置区（开始）：普通用户只需要改这一段 ----------
// 本脚本供用户填写的只有两张名单：我的直连域名、我的自有节点。
// 想把某个域名固定走某个组（例如把某个 AI 域名固定走自有
// 节点），不要改脚本——用 FlClash 的全局附加规则（配置 →
// 扩展 → 控制全局附加规则）：它独立于脚本存储，换脚本、
// 更新订阅都不受影响，README 里有写法示例。
//
// 【我的直连域名】个别要直连的站点，一行一个，优先级最高。
// 格式：只写域名后缀，不要带 http://、不要带路径。例如
// "example.cn" 会连同它的全部子域名一起直连。没有就留空。
const 我的直连域名 = [
// 例: "example.cn",
// 例: "my-server.example.com",
];
// ---------- 【v5 新增】我的自有节点 ----------
// 你自己搭的节点（自己的服务器 / PaaS / 自有隧道出口这类来路
// 完全在你手里的节点），一行写一个节点名，名字以 FlClash
// 「代理」页显示的为准。写在这里的节点组成最高信任的
// 「🔐 自有节点」组：国外AI / 金融支付 / 国外学校 / 人机验证
// 默认先走它；它整个挂掉时，经「🔐 自有优先」包装层自动
// 回落到纯净家宽（v5.2 起，见下方建组处说明）。
// - 顺序就是优先级：排前面的先用，挂了才轮到下一个；组是
//   故障转移型，选中的节点会粘住，不测速乱跳。
// - 匹配是宽松的：只认名字里的词和顺序，分隔符是空格还是
//   连字符、名字带不带国旗前后缀都不影响。
// - 【v5.4 提示】每条至少要含一个只属于你这个节点的独特词
//   （如自建服务名、主机商名）；只写国家或平台名这类泛词，
//   可能把机场的同名节点误捞进这个最高信任组。
// - 【v5.3】名字里带地区信号（国名、国家代码、国旗都算）
//   的节点，还会按地区生成子组「🔐 自有·<地区>」和带回落
//   的「🔐 自有·<地区>优先」，供附加规则把某个域名专钉到
//   某地区自有节点。想用地区子组，起名时记得带地区信号；
//   识别不出地区的节点只进自有全组，不影响默认路由。
// - 以后新搭的节点（VPS、其他平台）把名字加进来即可，不用
//   改脚本其他地方；某个名字写错或节点不在订阅里，只跳过
//   那一个；整张名单都对不上时自有组不建，严格分组自动按
//   原来那样走纯净家宽，不会断。
const 我的自有节点 = [
// 例: "MyServer-DE_host",
// 例: "自建-美国-01",
];
// ---------- 用户配置区（结束） ----------

// ---------- 国内支付直连（写死在脚本里，防扫码支付被代理出口风控拦） ----------
// 支付宝 / 微信支付 / 银联都是国内服务，直连才是正确出口；
// 扫码常走的聚合支付（拉卡拉、易宝、通联等）也一并直连。
// 这段优先级仅次于你顶部手动清单，高于金融组和 GEOSITE,cn。
// 【v4.1 收窄】qq.com / wechat.com 整段不再一锅端：QQ 只留四个
// 支付/安全主机（pay / qpay / midas / aq），微信国际版只留
// pay.wechat.com（WeChat Pay 香港）；其余子域名回落正常分类，
// 免得这条顶层规则盖住后面的广告拦截和将来的子域名规则。
const 国内支付直连域名 = [
"alipay.com", "alipay.cn", "alipayobjects.com", "alipaylog.com", "alipayplus.com", "antgroup.com",
"tenpay.com", "weixin.qq.com", "pay.qq.com", "qpay.qq.com", "midas.qq.com", "aq.qq.com", "pay.wechat.com",
"unionpay.com", "unionpaysecure.com", "95516.com", "chinapay.com", "unionpayintl.com",
"lakala.com", "yeepay.com", "allinpay.com", "99bill.com", "umpay.com", "qfpay.com", "swiftpass.cn", "heepay.com",
];

// ---------- 开关（改完重新粘贴即可） ----------
// 启用增强DNS：用脚本内置的防泄露 DNS（fake-ip + respect-rules +
// 国内外分流）。定稿预设为开——IPv6 收编需要的 fake-ip-range6
// 公网段设置就在这套 DNS 里；关掉它收编失效，DNS 回订阅自带那套。
const 启用增强DNS = true;
// 拦截QUIC：你的节点如果是 WS-TLS 这类不支持 UDP 的类型，
// 打开它能让浏览器立刻改走 TCP，YouTube / 谷歌加载更干脆，
// 不会先卡在 QUIC 上超时。如果以后用上支持 UDP 的节点
// （hysteria2 / tuic 等），请关掉它，否则会影响 UDP 应用。
const 拦截QUIC = false;
// 封锁自带DNS（默认关）：拦截应用绕过系统 DNS 的
// 两条路——DoT（853 端口的加密 DNS：安卓「私人 DNS」、部分
// 应用内置的加密解析）和 HTTPDNS（国内应用常用的自带解析，
// 如阿里 HTTPDNS）。打开后这类流量被直接拒绝，应用被迫回落
// 到系统 DNS、重新被本脚本的分流解析接管，广告拦截和分流
// 不再被绕开（做法借鉴 AkashaProxy 的同名规则）。
// 注意：手机上如果开着安卓「私人 DNS」且是严格指定主机模式，
// 打开本开关会让手机（假装）断网——手机上要先把私人 DNS
// 关掉或设为「自动」，再开这个开关；电脑上没有这个顾虑。
const 封锁自带DNS = false;
// 启用每日规则集（集大成新增）：从网上拉五套每天更新的规则集
// （666OS/rules 的广告、追踪、AI、加密货币 .mrs + AWAvenue 的
// 广告集）加一套 fake-ip 过滤集（DustinWin），补 GEOSITE 分类
// 的覆盖和时效。拉取走「🚀 节点选择」出去，每 24 小时自动更新
// 一次；某天拉不到也不影响使用——那几条规则自动不生效，其余
// 分流照旧。关掉后这些分类仍有内置 GEOSITE 规则兜底，只是
// 覆盖面和更新时效不如每日集。
const 启用每日规则集 = true;

// 家宽 / 纯净节点的识别关键词（按节点名匹配，不区分大小写）。
// 只有名字命中这些词的节点才会被认成家宽；名字里没这些词的
// 节点，哪怕实际出口是家宽，也不会被认出来——最稳的办法是
// 给节点改名时加上「家宽」或「住宅」，也可以把你自己的词
// 补进这一行。反过来，名字带这些词但实际不是家宽的节点也
// 会被误认，同样靠改名解决：识别只能依据名字。
const 家宽关键词 = /住宅|家宽|家寬|家庭宽带|民宽|双ISP|residential|broadband/i;
// 机场的说明类假节点（官网、到期提醒之类），不参与任何自动分组
const 说明节点关键词 = /官网|官方网站|订阅|到期|剩余|流量|重置|公告|客服|防走丢|网址|更新订阅|expire|traffic|official|website/i;

const 测速地址 = "https://www.gstatic.com/generate_204";

const 地区列表 = [
{ 名: "香港", 旗: "🇭🇰", 正则: /香港|🇭🇰|hong\s?kong|\bhk\b|\bhkg\b/i},
{ 名: "台湾", 旗: "🇹🇼", 正则: /台湾|台灣|🇹🇼|taiwan|taipei|台北|\btw\b|\btwn\b|\bTPE\b|\bTSA\b/i},
{ 名: "日本", 旗: "🇯🇵", 正则: /日本|🇯🇵|japan|tokyo|osaka|东京|東京|大阪|\bjp\b|\bjpn\b|\bNRT\b|\bHND\b|\bKIX\b/i},
{ 名: "新加坡", 旗: "🇸🇬", 正则: /新加坡|狮城|獅城|🇸🇬|singapore|\bsg\b|\bsgp\b|\bSIN\b/i},
{ 名: "韩国", 旗: "🇰🇷", 正则: /韩国|韓國|🇰🇷|korea|seoul|首尔|首爾|\bkr\b|\bkor\b|\bICN\b|\bGMP\b/i},
{ 名: "美国", 旗: "🇺🇸", 正则: /美国|美國|🇺🇸|united\s?states|america|los\s?angeles|san\s?jose|seattle|new\s?york|dallas|chicago|洛杉矶|洛杉磯|圣何塞|聖何塞|西雅图|纽约|紐約|达拉斯|芝加哥|\busa?\b|\bSJC\b|\bLAX\b|\bSEA\b|\bJFK\b|\bEWR\b|\bORD\b|\bDFW\b|\bIAD\b|\bATL\b|\bSFO\b/i},
{ 名: "加拿大", 旗: "🇨🇦", 正则: /加拿大|🇨🇦|canada|toronto|vancouver|多伦多|温哥华|\bca\b|\bcan\b|\bYYZ\b|\bYVR\b/i},
{ 名: "英国", 旗: "🇬🇧", 正则: /英国|英國|🇬🇧|united\s?kingdom|britain|london|伦敦|倫敦|\buk\b|\bgbr\b|\bLHR\b|\bLGW\b/i},
{ 名: "德国", 旗: "🇩🇪", 正则: /德国|德國|🇩🇪|germany|frankfurt|法兰克福|\bde\b|\bdeu\b/i},
{ 名: "澳大利亚", 旗: "🇦🇺", 正则: /澳大利亚|澳洲|🇦🇺|australia|sydney|悉尼|\bau\b|\baus\b|\bSYD\b|\bMEL\b/i},
// 【v4.2 扩充】以下为新增地区：双字国名 + 英文代码一律带词边界，
// 防 AkashaProxy 注释里那种误判（Russia 被判成 us、No.1 被判成
// 挪威之类）；印度与印度尼西亚用 (?!…) 排除写法互相分开；
// 法国不用 FRA 代码（它与法兰克福/法国二义，德国组已收法兰克福）。
{ 名: "法国", 旗: "🇫🇷", 正则: /法国|法國|🇫🇷|france|paris|巴黎|\bfr\b|\bCDG\b|\bORY\b/i},
{ 名: "荷兰", 旗: "🇳🇱", 正则: /荷兰|荷蘭|🇳🇱|netherlands|amsterdam|阿姆斯特丹|\bnl\b|\bAMS\b/i},
{ 名: "意大利", 旗: "🇮🇹", 正则: /意大利|義大利|🇮🇹|italy|rome|milan|罗马|羅馬|米兰|\bit\b|\bita\b|\bFCO\b|\bMXP\b/i},
{ 名: "西班牙", 旗: "🇪🇸", 正则: /西班牙|🇪🇸|spain|madrid|barcelona|马德里|巴塞罗那|\bes\b|\besp\b|\bMAD\b|\bBCN\b/i},
{ 名: "瑞士", 旗: "🇨🇭", 正则: /瑞士|🇨🇭|switzerland|zurich|苏黎世|\bch\b|\bche\b|\bZRH\b/i},
{ 名: "瑞典", 旗: "🇸🇪", 正则: /瑞典|🇸🇪|sweden|stockholm|斯德哥尔摩|\bse\b|\bswe\b|\bARN\b/i},
{ 名: "波兰", 旗: "🇵🇱", 正则: /波兰|波蘭|🇵🇱|poland|warsaw|华沙|\bpl\b|\bpol\b|\bWAW\b/i},
{ 名: "乌克兰", 旗: "🇺🇦", 正则: /乌克兰|烏克蘭|🇺🇦|ukraine|kyiv|基辅|\bua\b|\bukr\b|\bKBP\b/i},
{ 名: "俄罗斯", 旗: "🇷🇺", 正则: /俄罗斯|俄羅斯|🇷🇺|russia|moscow|莫斯科|\bru\b|\brus\b|\bSVO\b|\bDME\b/i},
{ 名: "土耳其", 旗: "🇹🇷", 正则: /土耳其|🇹🇷|turkey|istanbul|伊斯坦布尔|\btr\b|\btur\b|\bIST\b/i},
{ 名: "阿联酋", 旗: "🇦🇪", 正则: /阿联酋|迪拜|🇦🇪|emirates|dubai|\bae\b|\bare\b|\bDXB\b/i},
{ 名: "以色列", 旗: "🇮🇱", 正则: /以色列|🇮🇱|israel|tel\s?aviv|特拉维夫|\bil\b|\bisr\b|\bTLV\b/i},
{ 名: "印度", 旗: "🇮🇳", 正则: /印度(?!尼西亚)|🇮🇳|india|mumbai|孟买|德里|\bin\b|\bind\b|\bBOM\b|\bDEL\b/i},
{ 名: "泰国", 旗: "🇹🇭", 正则: /泰国|泰國|🇹🇭|thailand|bangkok|曼谷|\bth\b|\btha\b|\bBKK\b/i},
{ 名: "越南", 旗: "🇻🇳", 正则: /越南|🇻🇳|vietnam|河内|胡志明|\bvn\b|\bvnm\b|\bSGN\b|\bHAN\b/i},
{ 名: "菲律宾", 旗: "🇵🇭", 正则: /菲律宾|菲律賓|🇵🇭|philippines|manila|马尼拉|\bph\b|\bphl\b|\bMNL\b/i},
{ 名: "马来西亚", 旗: "🇲🇾", 正则: /马来西亚|馬來西亞|大马|🇲🇾|malaysia|吉隆坡|\bmy\b|\bmys\b|\bKUL\b/i},
{ 名: "印度尼西亚", 旗: "🇮🇩", 正则: /印度尼西亚|印尼|🇮🇩|indonesia|jakarta|雅加达|\bid\b|\bidn\b|\bCGK\b/i},
{ 名: "巴西", 旗: "🇧🇷", 正则: /巴西|🇧🇷|brazil|圣保罗|\bbr\b|\bbra\b|\bGRU\b/i},
{ 名: "阿根廷", 旗: "🇦🇷", 正则: /阿根廷|🇦🇷|argentina|\bar\b|\barg\b|\bEZE\b/i},
{ 名: "墨西哥", 旗: "🇲🇽", 正则: /墨西哥|🇲🇽|mexico|\bmx\b|\bmex\b|\bMEX\b/i},
{ 名: "新西兰", 旗: "🇳🇿", 正则: /新西兰|新西蘭|🇳🇿|new\s?zealand|奥克兰|\bnz\b|\bnzl\b|\bAKL\b/i},
{ 名: "南非", 旗: "🇿🇦", 正则: /南非|🇿🇦|south\s?africa|\bza\b|\bzaf\b|\bJNB\b/i},
{ 名: "欧洲其他", 旗: "🇪🇺", 正则: /欧洲|奧地利|奥地利|比利时|比利時|丹麦|丹麥|芬兰|芬蘭|爱尔兰|愛爾蘭|挪威|葡萄牙|捷克|匈牙利|罗马尼亚|羅馬尼亞|希腊|希臘|卢森堡|盧森堡|冰岛|冰島|🇦🇹|🇧🇪|🇩🇰|🇫🇮|🇮🇪|🇳🇴|🇵🇹|🇨🇿|🇭🇺|🇷🇴|🇬🇷|🇱🇺|🇮🇸|austria|belgium|denmark|finland|ireland|norway|portugal|czech|hungary|romania|greece|luxembourg|iceland|vienna|维也纳|\bVIE\b|\bBRU\b|\bCPH\b|\bHEL\b|\bDUB\b|\bOSL\b|\bLIS\b|\bPRG\b|\bBUD\b|\bOTP\b|\bATH\b/i},
];

function main(config) {
if (启用增强DNS) {
// 【IPv6 收编】顶层打开核心的 IPv6 处理；给虚拟网卡补 IPv6 地址，
// 核心才会为它建立 v6 路由，物理网卡的 v6 流量才会被收进隧道。
// 【v5.4】收编依赖的 fake-ip-range6 / dns.ipv6 都在下面这套内置
// DNS 里，故两行强制设置自 v5.4 起与增强 DNS 开关联动：开关开
// 时与旧版完全一致；关时脚本对 IPv6 完全不插手、回订阅原样。
config["ipv6"] = true;
if (config.tun && typeof config.tun === "object") {
// 【v3.3】强制配套：与 DNS 的 fake-ip-range6 同段（2001:2::），
// 覆盖 FlClash 自己注入的 fdfe 地址，两处不一致收编不完整。
config.tun["inet6-address"] = ["2001:2::1/126"];
}
config.dns = {
enable: true, ipv6: true, "enhanced-mode": "fake-ip",
"fake-ip-range": "198.18.0.1/16",
"fake-ip-range6": "2001:2::1/64",
"fake-ip-filter": ["*.lan", "*.local", "+.msftconnecttest.com", "+.msftncsi.com", "localhost.ptlogin2.qq.com", "geosite:private", "geosite:category-ntp"],
"respect-rules": true,
"default-nameserver": ["223.5.5.5", "119.29.29.29"],
"proxy-server-nameserver": ["https://dns.alidns.com/dns-query", "https://doh.pub/dns-query"],
"direct-nameserver": ["223.5.5.5", "119.29.29.29"],
nameserver: ["https://cloudflare-dns.com/dns-query#🌐 DNS 出口", "https://dns.google/dns-query#🌐 DNS 出口", "https://1.1.1.1/dns-query#🌐 DNS 出口", "https://8.8.8.8/dns-query#🌐 DNS 出口"],
"nameserver-policy": {
"geosite:private": ["223.5.5.5", "119.29.29.29"],
"geosite:cn": ["https://dns.alidns.com/dns-query", "https://doh.pub/dns-query"],
"geosite:geolocation-!cn": ["https://cloudflare-dns.com/dns-query#🌐 DNS 出口", "https://dns.google/dns-query#🌐 DNS 出口", "https://1.1.1.1/dns-query#🌐 DNS 出口", "https://8.8.8.8/dns-query#🌐 DNS 出口"],
},
};
if (启用每日规则集) config.dns["fake-ip-filter"].push("rule-set:fakeip-filter", "rule-set:fakeip-filter-gh");
}
const 原节点 = Array.isArray(config.proxies)? config.proxies: [];
const 节点名 = 原节点.map((p) => p && p.name).filter(Boolean);
const 有节点名单 = 节点名.length > 0;

const 真实节点 = 节点名.filter((n) =>!说明节点关键词.test(n));
const 纯净节点 = 真实节点.filter((n) => 家宽关键词.test(n));
const 快速节点 = 真实节点.filter((n) =>!家宽关键词.test(n));
// 订阅里一个家宽节点都没有时，纯净组先用全部节点顶着，保证能用；
// 以后换了带家宽的订阅/节点，会自动只认家宽节点。
const 地区优先 = ["美国", "日本", "韩国", "台湾", "香港", "新加坡", "英国", "德国", "澳大利亚", "法国", "荷兰", "加拿大", "泰国", "马来西亚", "越南", "菲律宾", "印度尼西亚", "印度", "意大利", "西班牙", "瑞士", "瑞典", "俄罗斯", "土耳其", "波兰", "乌克兰", "阿联酋", "以色列", "巴西", "阿根廷", "墨西哥", "新西兰", "南非", "欧洲其他"];
const 优先序 = (n) => { const i = 地区优先.findIndex((r) => { const d = 地区列表.find((x) => x.名 === r); return d && d.正则.test(n); }); return i < 0 ? 99 : i; };
const 纯净节点排序 = [...纯净节点].sort((a, b) => 优先序(a) - 优先序(b));
// 【v5.4】两个池的末级兜底再补一层「全部节点名（含说明节点）」：
// 仅在订阅内联名单只剩说明节点的极端退化情形下触发——否则空
// 成员组会让内核拒载整份配置（v1.19.34 实测 fatal）。正常订
// 阅读不到这一层，节点分类与旧版完全一致。
const 纯净池 = 纯净节点.length? 纯净节点排序: (真实节点.length? 真实节点: 节点名);
const 快速池 = 快速节点.length? 快速节点: (真实节点.length? 真实节点: 节点名);

const groups = [];
const 已建组 = new Set();
const 建组 = (obj) => { groups.push(obj); 已建组.add(obj.name); return obj.name;};
// 从候选名单里挑出真实存在的组/节点，去重；一个都不剩时用兜底
const 挑 = (候选, 兜底) => {
const out = [];
for (const x of 候选) {
if (!x) continue;
if (x === "DIRECT" || x === "REJECT" || 已建组.has(x) || 节点名.includes(x)) {
if (!out.includes(x)) out.push(x);
}
}
return out.length? out: [兜底 || "DIRECT"];
};
const 自动参数 = { url: 测速地址, interval: 300, lazy: true, timeout: 3000, "max-failed-times": 3};
// 【v4.1 性能调优】成员上百的大测速组（DNS 出口、快速自动、
// DNS 引用兜底组）间隔放宽到 600 秒，砍掉约一半常开测速流量；
// 地区测速组仍用上面的 300 秒（延迟优化靠它们）。
const 大组自动参数 = {...自动参数, interval: 600 };
// 【v1.0.5】智能选组参数：mihomo ≥ v1.19.33 的 smart 组按真实
// 流量打分选节点（成功率 / 建连+延迟 / 上下行量与会话时长 /
// 时间衰减，7 天历史），冷启动回落延迟序。url / interval 只供
// 健康检查排延迟序；不带 lazy / timeout / max-failed-times
// （smart 未文档化这些键，严格解析下未知键有风险）。只用于
// 自动选速组；DNS 出口与 DNS 引用补组仍用 url-test。
const 智能参数 = { url: 测速地址, interval: 300 };
const 大组智能参数 = {...智能参数, interval: 600 };
// 【v4.1 性能调优】住宅故障转移组 120 → 300 秒：切换靠
// max-failed-times 触发的即时复检——硬故障（连接被拒）通常
// 数秒内切换，黑洞型故障（丢包无回应）取决于超时与失败次数、
// 可能十几秒（v5.4 注释修正，参数未动），定时检查只是兜底。
const 故障转移参数 = { url: 测速地址, interval: 300, lazy: true, timeout: 3000, "max-failed-times": 2 };
// 自有层专用故障转移参数：与通用参数相同、仅 lazy 改为 false。
// 自有层是嵌套 fallback（优先包装组 → 地区子组 → 节点）：lazy:true
// 时子组不承载流量就不做健康检查，父组拿不到子组的新鲜存活证据，
// 会跳过还活着的子组、停在后备成员上不回切；改为常开健康检查后，
// 父组能及时看到子组存活并自动切回。只用于自有层建组点。
const 自有故障转移参数 = {...故障转移参数, lazy: false };

// ---------- 【v5.4 · 方案C】混合下发（内联 + 代理集并存）准备 ----------
// 点名模式原本看不见代理集节点（自有层除外）。混合下发时给通用
// 分组补 use 点名引入全部代理集，再按各组口径配 filter /
// exclude-filter 让内核补分类——filter 只筛 use 等自动收集的
// 成员、不碰显式 proxies（官方文档 + 真内核双版本实测），故 JS
// 已分好类的内联成员不会被二次误筛。不用任何 include-all*：
// include-all-providers 会使 use 失效（官方文档明示），且
// include-all* 成员按名称重排、会打乱点名模式的优先级顺序。
// 纯内联（无代理集）与纯代理集（运行时分支）都不经此逻辑。
const 代理集源 = Object.keys(config["proxy-providers"] || {});
const 混合下发 = 有节点名单 && 代理集源.length > 0;
// 【v1.0.1 修复 R1】JS 正则经 .source 序列化为内核 filter 时
// i 标志丢失，而 Mihomo 编译 filter 大小写敏感：Provider /
// 混合下发时英文代码名节点（如 JP-01、Tokyo-01）会因大小写
// 对不上进不了地区组，家宽识别同理。下发内核的每条 filter
// 原子统一经 滤() / 滤源() 补 (?i)，与脚本 JS 侧（正则带 i
// 标志）的分类口径对齐；JS 侧逻辑一字未动。
const 滤 = (re) => "(?i)" + re.source;
const 滤源 = (s) => "(?i)" + s;
const 收集排除 = 滤(家宽关键词) + "|" + 滤(说明节点关键词);
const 全部地区正则 = 地区列表.map((d) => 滤(d.正则)).join("|");

// ---------- 第一层：地区组（快速 = 智能选组，纯净 = 故障转移保稳定） ----------
const 地区快速组 = [];
const 地区纯净组 = [];
const 地区组名 = (旗, 名, 后缀) => `${旗} ${名}${后缀}`;

if (有节点名单) {
for (const 地区 of 地区列表) {
const 本区 = 真实节点.filter((n) => 地区.正则.test(n));
const 本区纯净 = 本区.filter((n) => 家宽关键词.test(n));
const 本区快速 = 本区.filter((n) =>!家宽关键词.test(n));
// 【v5.4】混合下发时两组必建：内联没节点的地区也要建（成员靠
// use 在运行时补），无内联成员时省略 proxies 键而非写空数组。
if (本区快速.length || 混合下发) {
const 组 = { name: 地区组名(地区.旗, 地区.名, "快速"), type: "smart" };
if (本区快速.length) 组.proxies = 本区快速;
组.tolerance = 50; Object.assign(组, 智能参数);
if (混合下发) { 组.use = 代理集源; 组.filter = 滤(地区.正则); 组["exclude-filter"] = 收集排除; }
地区快速组.push(建组(组));
}
if (本区纯净.length || 混合下发) {
const 组 = { name: 地区组名(地区.旗, 地区.名, "纯净"), type: "fallback" };
if (本区纯净.length) 组.proxies = 本区纯净;
Object.assign(组, 故障转移参数);
if (混合下发) { 组.use = 代理集源; 组.filter = `^(?=.*(?:${滤(地区.正则)}))(?=.*(?:${滤(家宽关键词)})).*$`; 组["exclude-filter"] = 滤(说明节点关键词); }
地区纯净组.push(建组(组));
}
}
// 【v4.2】其他地区拆开：快速节点仍是智能选组，住宅节点单独成
// 「🌐 其他纯净」故障转移组，不再快慢混装在一个测速组里。
// 【v5.4】混合下发时同样必建：代理集成员用「不命中任一地区」
// 的否定前视 filter 补分类（与内联的 some 取反口径一致）。
const 其他节点 = 真实节点.filter((n) =>!地区列表.some((d) => d.正则.test(n)));
const 其他快速 = 其他节点.filter((n) =>!家宽关键词.test(n));
const 其他纯净节点 = 其他节点.filter((n) => 家宽关键词.test(n));
if (其他快速.length || 混合下发) {
const 组 = { name: "🌐 其他地区", type: "smart" };
if (其他快速.length) 组.proxies = 其他快速;
组.tolerance = 50; Object.assign(组, 智能参数);
if (混合下发) { 组.use = 代理集源; 组.filter = `^(?!.*(?:${全部地区正则})).*$`; 组["exclude-filter"] = 收集排除; }
地区快速组.push(建组(组));
}
if (其他纯净节点.length || 混合下发) {
const 组 = { name: "🌐 其他纯净", type: "fallback" };
if (其他纯净节点.length) 组.proxies = 其他纯净节点;
Object.assign(组, 故障转移参数);
if (混合下发) { 组.use = 代理集源; 组.filter = `^(?!.*(?:${全部地区正则})).*(?:${滤(家宽关键词)})`; 组["exclude-filter"] = 滤(说明节点关键词); }
地区纯净组.push(建组(组));
}
} else {
// 订阅用 proxy-providers 提供节点、拿不到节点名时：
// 改用内核自带的 include-all + filter 在运行时按名字分类。
const 排除 = 滤(家宽关键词) + "|" + 滤(说明节点关键词);
for (const 地区 of 地区列表) {
地区快速组.push(建组({ name: 地区组名(地区.旗, 地区.名, "快速"), type: "smart", "include-all": true, filter: 滤(地区.正则), "exclude-filter": 排除, tolerance: 50,...智能参数}));
地区纯净组.push(建组({ name: 地区组名(地区.旗, 地区.名, "纯净"), type: "fallback", "include-all": true, filter: `^(?=.*(?:${滤(地区.正则)}))(?=.*(?:${滤(家宽关键词)})).*$`, "exclude-filter": 滤(说明节点关键词),...故障转移参数}));
}
}
const 找地区组 = (名, 后缀) => {
const 地区 = 地区列表.find((d) => d.名 === 名);
if (!地区) return null;
const gname = 地区组名(地区.旗, 地区.名, 后缀);
return 已建组.has(gname)? gname: null;
};

// ---------- 订阅自带 DNS 依赖的出口组（必须保留，名字不能改） ----------
// 原订阅的 DNS 服务器写了「#🌐 DNS 出口」，意思是 DNS 查询要从这个组出去。
// 这个组一旦不存在，国外域名就解析不了。所以这里按原样重建它：
// 一个对全部节点自动测速的组。
let DNS出口;
if (有节点名单) {
const 出口组 = { name: "🌐 DNS 出口", type: "url-test", proxies: 真实节点.length ? 真实节点 : 节点名, tolerance: 50, ...大组自动参数 };
if (混合下发) { 出口组.use = 代理集源; 出口组["exclude-filter"] = 滤(说明节点关键词); }
DNS出口 = 建组(出口组);
} else {
DNS出口 = 建组({ name: "🌐 DNS 出口", type: "url-test", "include-all": true, "exclude-filter": 滤(说明节点关键词), tolerance: 50, ...大组自动参数 });
}

// ---------- 第二层：汇总组 ----------
let 快速自动, 纯净家宽, 全部节点;
if (有节点名单) {
const 快组 = { name: "⚡ 快速自动", type: "smart", proxies: 快速池, tolerance: 50,...大组智能参数};
if (混合下发) { 快组.use = 代理集源; 快组["exclude-filter"] = 收集排除; }
快速自动 = 建组(快组);
const 纯组 = { name: "🏠 纯净家宽", type: "fallback", proxies: 纯净池,...故障转移参数};
if (混合下发) { 纯组.use = 代理集源; 纯组.filter = 滤(家宽关键词); 纯组["exclude-filter"] = 滤(说明节点关键词); }
纯净家宽 = 建组(纯组);
const 全组 = { name: "📦 全部节点", type: "select", proxies: 真实节点.length? 真实节点: 节点名};
if (混合下发) { 全组.use = 代理集源; 全组["exclude-filter"] = 滤(说明节点关键词); }
全部节点 = 建组(全组);
} else {
const 排除 = 滤(家宽关键词) + "|" + 滤(说明节点关键词);
快速自动 = 建组({ name: "⚡ 快速自动", type: "smart", "include-all": true, "exclude-filter": 排除, tolerance: 50,...大组智能参数});
纯净家宽 = 建组({ name: "🏠 纯净家宽", type: "fallback", "include-all": true, filter: 滤(家宽关键词), "exclude-filter": 滤(说明节点关键词),...故障转移参数});
全部节点 = 建组({ name: "📦 全部节点", type: "select", "include-all": true, "exclude-filter": 滤(说明节点关键词)});
}

// ---------- 【v5 新增】自有节点层（最高信任） ----------
// 「我的自有节点」名单里的节点组成本组：自己搭的节点，来路和
// 出口都只在自己手里。匹配用宽松口径（只认名字里的词与
// 顺序，分隔符是何种字符、带不带前后缀都不影响）。名单
// 顺序即优先级；本组是
// 故障转移：第一个活着的节点粘住用，整组都挂了，上层严格
// 分组再回落纯净家宽。名单为空、或（无代理集下发时）一个
// 名字都对不上：不建本组，严格分组的成员名单会自动跳过它。
const 宽松正则源 = (s) => {
const 转义 = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const 段 = s.split(/[^A-Za-z0-9一-鿿]+/).filter(Boolean).map(转义);
return 段.length ? 段.join(".+") : 转义(s);
};
let 自有节点 = null;
let 自有条目 = [], 自有订阅源 = [], 自有内联命中 = null;
{
const 条目 = (Array.isArray(我的自有节点) ? 我的自有节点 : []).filter((x) => typeof x === "string" && x.trim());
自有条目 = 条目;
if (条目.length) {
const 订阅源 = Object.keys(config["proxy-providers"] || {});
自有订阅源 = 订阅源;
if (订阅源.length) {
// 有代理集下发：组员由内核运行时按宽松 filter 从全部来源
// 按宽松 filter 从全部来源（含内联名单）里捞，混合下发、
// 名字带前后缀都稳。
自有节点 = 建组({ name: "🔐 自有节点", type: "fallback", "include-all": true, "include-all-proxies": true, "include-all-providers": true, use: 订阅源, filter: 条目.map((x) => 滤源(宽松正则源(x))).join("|"), ...自有故障转移参数 });
} else {
// 纯内联下发：脚本直接按宽松口径点名，一个都对不上就不建组。
const 内联命中 = [];
for (const 条 of 条目) {
const re = new RegExp(宽松正则源(条), "i");
for (const n of 真实节点) if (re.test(n) && !内联命中.includes(n)) 内联命中.push(n);
}
if (内联命中.length) { 自有内联命中 = 内联命中; 自有节点 = 建组({ name: "🔐 自有节点", type: "fallback", proxies: 内联命中, ...自有故障转移参数 }); }
}
}
}

// 【v5.2 新增】自有优先：故障转移包装层（成员：自有节点组 →
// 纯净家宽）。严格分组本身是选择组、第一成员挂掉不会自己
// 改道，所以把「先自有、挂了回落纯净」交给这一层：自有组
// 还活着就一直走它，整组挂掉核心自动顺延纯净家宽，自有组
// 恢复后又自动切回。严格分组的第一成员指向本组即可；自有
// 组没建成时本组也不建，严格分组自动跳过它、按原样走
// 纯净家宽。
let 自有优先 = null;
if (自有节点) 自有优先 = 建组({ name: "🔐 自有优先", type: "fallback", proxies: [自有节点, 纯净家宽], ...自有故障转移参数 });

// 【v5.3 新增】自有层按地区拆子组：名字里带地区信号的自有
// 节点，按地区组成「🔐 自有·<地区>」（故障转移），并配
// 「🔐 自有·<地区>优先」包装组（本地区自有 → 自有全组 →
// 纯净家宽），供附加规则按地区钉自有节点。地区识别与地区
// 组同源（地区列表的正则），另外把名字按分隔符拆开再认
// 一次——国家代码藏在 MyServer-DE 这类连字符段里时也能
// 认出来。识别不出地区的节点不进子组、只在自有全组里。
if (自有节点) {
const 认地区 = (名) => {
const 规范 = 名.replace(/[^A-Za-z0-9一-鿿]+/g, " ");
return 地区列表.filter((d) => d.正则.test(名) || d.正则.test(规范));
};
const 建地区子组 = (地区, 组成员) => {
const 子 = 建组({ name: `🔐 自有·${地区.名}`, type: "fallback", ...组成员, ...自有故障转移参数 });
建组({ name: `🔐 自有·${地区.名}优先`, type: "fallback", proxies: [子, 自有节点, 纯净家宽], ...自有故障转移参数 });
};
if (自有订阅源.length) {
// 代理集下发：按名单条目本身的地区归属建子组，成员 filter
// 只用归到该地区的条目（与自有全组同一种宽松口径）——不
// 在运行时再拿地区正则去套真实节点名，因为 MyServer-DE_x
// 这类名字里代码后面跟下划线时 \b 边界会失配，全组认得
// 的节点子组反而认不得。地区归属在建组时按条目判定
// （含拆词规范化），条目写了什么地区就归什么地区。
const 按条目地区 = new Map();
for (const 条 of 自有条目) for (const d of 认地区(条)) {
if (!按条目地区.has(d.名)) 按条目地区.set(d.名, { 地区: d, 条目: [] });
按条目地区.get(d.名).条目.push(条);
}
for (const { 地区: d, 条目: 们 } of 按条目地区.values()) {
建地区子组(d, { "include-all": true, "include-all-proxies": true, "include-all-providers": true, use: 自有订阅源, filter: 们.map((x) => 滤源(宽松正则源(x))).join("|") });
}
} else if (自有内联命中) {
// 纯内联下发：直接按真实节点名分类点名。
const 按地区 = new Map();
for (const n of 自有内联命中) for (const d of 认地区(n)) {
if (!按地区.has(d.名)) 按地区.set(d.名, { 地区: d, 节点: [] });
按地区.get(d.名).节点.push(n);
}
for (const { 地区: d, 节点 } of 按地区.values()) 建地区子组(d, { proxies: 节点 });
}
}

// 人机验证只走自有节点组：成员只剩自有节点一个，不再回落
// 纯净家宽（公共版 v1.0.4）。自有组没建成时兜底 DIRECT——
// 住宅池节点质量参差，验证组件从坏节点上经常加载不出来；
// 宁可直连或断，也不在坏池子里抽奖。组本身仍是故障转移、
// 不测速乱跳。
const 人机验证 = 建组({ name: "🛡️ 人机验证", type: "fallback", proxies: 挑([自有节点], "DIRECT"), ...故障转移参数 });

// 【v4.2 新增】粘性均衡：负载均衡（一致性散列）——同一个目标
// 域名永远落到同一个节点，不同域名摊开到整个快速池；介于
// 快速自动（全体挤最快、出口会跳）和纯净家宽（全体钉一个）
// 之间的中间档。只作宽松业务组的备选，默认出口不变。
let 粘性均衡;
if (有节点名单) {
const 粘组 = { name: "🧲 粘性均衡", type: "load-balance", strategy: "consistent-hashing", proxies: 快速池,...自动参数 };
if (混合下发) { 粘组.use = 代理集源; 粘组["exclude-filter"] = 收集排除; }
粘性均衡 = 建组(粘组);
} else {
粘性均衡 = 建组({ name: "🧲 粘性均衡", type: "load-balance", strategy: "consistent-hashing", "include-all": true, "exclude-filter": 滤(家宽关键词) + "|" + 滤(说明节点关键词),...自动参数 });
}

const 节点选择 = 建组({
name: "🚀 节点选择", type: "select",
proxies: 挑([快速自动, 粘性均衡, 纯净家宽, 自有节点,...地区快速组,...地区纯净组, 全部节点, "DIRECT"]),
});

// ---------- 第三层：业务组（大类 + 细分） ----------
const 国外AI = 建组({
name: "🤖 国外AI", type: "select",
// 【v5 改 / v5.2 修正】默认走自有优先层：先自有节点，整组
// 挂掉自动回落纯净家宽（选择组本身不会改道，靠包装层实现）
proxies: 挑([自有优先, 纯净家宽, 找地区组("美国", "纯净"), 找地区组("日本", "纯净"), 找地区组("新加坡", "纯净"), 找地区组("美国", "快速"), 节点选择], 纯净家宽),
});
const 国内AI = 建组({
name: "🧠 国内AI", type: "select",
// 默认直连；想让 DeepSeek、豆包这些走国外节点时，把本组切到别的成员即可
proxies: 挑(["DIRECT", 节点选择, 纯净家宽, 快速自动]),
});
const 奈飞严选 = 建组({
name: "🎬 奈飞严选", type: "select",
proxies: 挑([纯净家宽, 找地区组("美国", "纯净"), 找地区组("日本", "纯净"), 找地区组("香港", "纯净"), 找地区组("新加坡", "纯净"), 找地区组("台湾", "纯净"), 节点选择], 纯净家宽),
});
const 流媒体严选 = 建组({
name: "🎞️ 流媒体严选", type: "select",
// Disney+ / Max / Prime Video 这类查地区和 IP 严的平台
proxies: 挑([纯净家宽, 找地区组("美国", "纯净"), 找地区组("日本", "纯净"), 找地区组("香港", "纯净"), 找地区组("新加坡", "纯净"), 奈飞严选, 节点选择], 纯净家宽),
});
const 金融支付 = 建组({
name: "💳 金融支付", type: "select",
// 银行 / 支付 / 交易所最怕 IP 乱跳和共享脏 IP。【v5 改 /
// v5.2 修正】默认走自有优先层：先自有节点，整组挂掉自动
// 回落纯净家宽（选择组本身不会改道，靠包装层实现）
proxies: 挑([自有优先, 纯净家宽, 找地区组("美国", "纯净"), 找地区组("日本", "纯净"), 节点选择], 纯净家宽),
});
const 油管优选 = 建组({
name: "📺 油管优选", type: "select",
// YouTube / Twitch / TikTok 这类对 IP 不挑的，速度优先
proxies: 挑([快速自动, 粘性均衡, 找地区组("香港", "快速"), 找地区组("日本", "快速"), 找地区组("新加坡", "快速"), 找地区组("台湾", "快速"), 找地区组("韩国", "快速"), 节点选择, 纯净家宽], 快速自动),
});
const 音乐 = 建组({
name: "🎵 音乐", type: "select",
proxies: 挑([快速自动, 粘性均衡, 纯净家宽, 节点选择, "DIRECT"]),
});
const 社交通讯 = 建组({
name: "📱 社交通讯", type: "select",
proxies: 挑([快速自动, 粘性均衡, 节点选择, 纯净家宽]),
});
const 谷歌服务 = 建组({
name: "🔍 谷歌服务", type: "select",
proxies: 挑([快速自动, 粘性均衡, 找地区组("香港", "快速"), 找地区组("日本", "快速"), 找地区组("新加坡", "快速"), 节点选择, 纯净家宽], 快速自动),
});
const 微软服务 = 建组({
name: "🪟 微软服务", type: "select",
// 微软国内有 CDN 的部分已在规则里单独直连，这里默认走快速
proxies: 挑([快速自动, "DIRECT", 节点选择, 纯净家宽]),
});
const 苹果服务 = 建组({
name: "🍎 苹果服务", type: "select",
proxies: 挑(["DIRECT", 快速自动, 节点选择]),
});
const 国外学校 = 建组({
name: "🎓 国外学校", type: "select",
// 学校门户是身份登录、对 IP 敏感。【v5 改 / v5.2 修正】
// 默认走自有优先层并固定住：先自有节点，整组挂掉自动回落
// 纯净家宽（选择组本身不会改道，靠包装层实现）
proxies: 挑([自有优先, 纯净家宽, 找地区组("美国", "纯净"), 找地区组("英国", "纯净"), 节点选择, 快速自动], 纯净家宽),
});
const 国内学校 = 建组({
name: "🏫 国内学校", type: "select",
proxies: 挑(["DIRECT", 节点选择]),
});
const 开发服务 = 建组({
name: "👨‍💻 开发服务", type: "select",
proxies: 挑([快速自动, 粘性均衡, 节点选择, 纯净家宽]),
});
const 游戏 = 建组({
name: "🎮 游戏", type: "select",
proxies: 挑([找地区组("香港", "快速"), 找地区组("日本", "快速"), 找地区组("新加坡", "快速"), 找地区组("台湾", "快速"), 快速自动, "DIRECT", 节点选择], 快速自动),
});
const 国外网站 = 建组({
name: "🌍 国外网站", type: "select",
proxies: 挑([节点选择, 快速自动, 粘性均衡, 纯净家宽, 全部节点, "DIRECT"]),
});
const 国内网站 = 建组({
name: "🇨🇳 国内网站", type: "select",
proxies: 挑(["DIRECT", 节点选择]),
});
const 漏网之鱼 = 建组({
name: "🐟 漏网之鱼", type: "select",
proxies: 挑([节点选择, 快速自动, 纯净家宽, "DIRECT"]),
});

// ---------- 通用兜底：DNS 里用 #组名 引用的组，一个都不能缺 ----------
// 不同订阅给这个组起的名字不一样（不一定叫 🌐 DNS 出口）。
// 这里扫描最终生效的 DNS 配置，把它引用到的组名全部找出来，
// 缺哪个就按「全部节点自动测速」补建哪个，保证换个订阅、
// 换台电脑也不会因为缺组导致 DNS 失效。
const 引用组名 = new Set();
const 收集引用 = (v) => {
if (typeof v === "string") { const i = v.lastIndexOf("#"); if (i >= 0 && i < v.length - 1) 引用组名.add(v.slice(i + 1).trim()); }
else if (Array.isArray(v)) v.forEach(收集引用);
else if (v && typeof v === "object") Object.values(v).forEach(收集引用);
};
收集引用(config.dns);
for (const 名 of 引用组名) {
if (!名 || 已建组.has(名)) continue;
if (有节点名单) { const 补组 = { name: 名, type: "url-test", proxies: 真实节点.length ? 真实节点 : 节点名, tolerance: 50, ...大组自动参数 }; if (混合下发) { 补组.use = 代理集源; 补组["exclude-filter"] = 滤(说明节点关键词); } 建组(补组); }
else 建组({ name: 名, type: "url-test", "include-all": true, "exclude-filter": 滤(说明节点关键词), tolerance: 50, ...大组自动参数 });
}

config["proxy-groups"] = groups;

// ---------- 规则（从上往下匹配，命中即停，顺序就是优先级） ----------
const rules = [];
const 加 = (条件, 目标) => rules.push(`${条件},${目标}`);

// 0. 直连名单，优先级最高
// 想把某个域名固定走某个组（指定节点、学校域名等），用
// FlClash 的全局附加规则（配置 → 扩展 → 控制全局附加
// 规则）：它独立于脚本存储，换脚本、更新订阅都不受影响。
// 例如把某个域名固定走自有节点：类型选「域名后缀」，内容
// 填域名，目标选「🔐 自有节点」或带回落的「🔐 自有优先」。
for (const d of 我的直连域名) 加(`DOMAIN-SUFFIX,${d}`, "DIRECT");
for (const d of 国内支付直连域名) 加(`DOMAIN-SUFFIX,${d}`, "DIRECT"); // 国内支付直连（写死，防扫码风控）

// 1. 局域网 / 本机直连，广告拦截
// 0.5 人机验证组件（Turnstile / hCaptcha / reCAPTCHA / Arkose）固定走自有节点出口（v1.0.4 起不再回落纯净家宽）
for (const d of ["challenges.cloudflare.com", "hcaptcha.com", "recaptcha.net", "arkoselabs.com", "funcaptcha.com"]) {
加(`DOMAIN-SUFFIX,${d}`, 人机验证);
}

// 0.6 封锁自带 DNS（开关）：DoT(853) 与 HTTPDNS 两条绕行路
if (封锁自带DNS) {
rules.push("AND,((DST-PORT,853)),REJECT");
加("GEOSITE,category-httpdns-cn", "REJECT");
rules.push("IP-CIDR,203.107.1.0/24,REJECT,no-resolve");
}
if (拦截QUIC) rules.push("AND,((NETWORK,UDP),(DST-PORT,443)),REJECT");
加("GEOSITE,private", "DIRECT");
rules.push("GEOIP,private,DIRECT,no-resolve");
加("GEOSITE,category-ads-all", "REJECT");
// 1.5 每日规则集：广告 + 追踪 + AWAvenue，与上面的 GEOSITE 广告互补，谁先命中谁算
if (启用每日规则集) {
rules.push("RULE-SET,AdsDaily,REJECT");
rules.push("RULE-SET,TrackingDaily,REJECT");
rules.push("RULE-SET,TrackingDailyMeta,REJECT"); // MetaCubeX 同源追踪集，与 666OS 那份双源并行（并集，非主备切换）
rules.push("RULE-SET,AWAvenueAds,REJECT");
}

// 2. 国内 AI（先于国内直连，这样你把组切到国外时真能走国外）
加("GEOSITE,category-ai-cn", 国内AI);
for (const d of ["deepseek.com", "doubao.com", "moonshot.cn", "chatglm.cn", "bigmodel.cn", "hailuoai.com", "minimaxi.com", "stepfun.com", "xfyun.cn", "tiangong.cn", "baichuan-ai.com", "rwkv.cn", "wenxin.baidu.com", "yuanbao.tencent.com", "hunyuan.tencent.com"]) {
加(`DOMAIN-SUFFIX,${d}`, 国内AI);
}

// 3. 国外 AI（要求严：纯净节点、IP 要稳，不要用自动测速乱跳）
// 固定清单经专项调研扩到 45 条：补上 GEOSITE 分类里
// 缺的 Character.AI / Runway / Suno / Replicate / Together /
// Phind / You.com / Sourcegraph / Leonardo / HeyGen 等，
// 远程 AI 集哪天没了也不影响这些服务走纯净节点。
for (const d of ["gemini.google.com", "aistudio.google.com", "notebooklm.google.com", "deepmind.google", "chatgpt.com", "openai.com", "oaistatic.com", "oaiusercontent.com", "anthropic.com", "claude.ai", "perplexity.ai", "x.ai", "grok.com", "mistral.ai", "huggingface.co", "poe.com", "copilot.microsoft.com", "cursor.com", "cursor.sh", "windsurf.com", "codeium.com", "character.ai", "runway.com", "suno.com", "replicate.com", "together.ai", "phind.com", "you.com", "sourcegraph.com", "groq.com", "cohere.ai", "cohere.com", "elevenlabs.io", "elevenlabs.com", "midjourney.com", "openrouter.ai", "meta.ai", "claude.com", "perplexity.com", "hf.co", "sora.com", "chat.com", "deepmind.com", "leonardo.ai", "heygen.com"]) {
加(`DOMAIN-SUFFIX,${d}`, 国外AI);
}
加("GEOSITE,category-ai-!cn", 国外AI);
// 每日 AI 集：补 GEOSITE 没收录的新 AI 服务与端点，同样走纯净节点
if (启用每日规则集) rules.push(`RULE-SET,AIDaily,${国外AI}`);

// 3.5 金融支付（银行、支付、券商、交易所：IP 必须稳且干净）
for (const d of [
"paypal.com", "paypalobjects.com", "wise.com", "revolut.com", "stripe.com", "payoneer.com", "skrill.com", "venmo.com", "cash.app", "westernunion.com", "remitly.com",
"chase.com", "bankofamerica.com", "wellsfargo.com", "citi.com", "americanexpress.com", "capitalone.com", "discover.com", "hsbc.com", "fidelity.com", "schwab.com", "vanguard.com", "interactivebrokers.com", "robinhood.com",
"binance.com", "okx.com", "coinbase.com", "bybit.com", "kraken.com", "bitget.com", "gate.io", "kucoin.com", "crypto.com",
]) {
加(`DOMAIN-SUFFIX,${d}`, 金融支付);
}
// 每日加密货币集：交易所 / 钱包的完整域名集，补上面精选清单之外的
if (启用每日规则集) { rules.push(`RULE-SET,CryptoDaily,${金融支付}`); rules.push(`RULE-SET,CryptoDailyGh,${金融支付}`); }

// 4. 流媒体严选（奈飞单独一组，其他严查平台一组）
加("GEOSITE,netflix", 奈飞严选);
rules.push(`GEOIP,netflix,${奈飞严选},no-resolve`);
加("GEOSITE,disney", 流媒体严选);
加("GEOSITE,hbo", 流媒体严选);
加("GEOSITE,primevideo", 流媒体严选);

// 5. 对 IP 不挑的视频：速度优先
加("GEOSITE,youtube", 油管优选);
加("GEOSITE,twitch", 油管优选);
加("GEOSITE,tiktok", 油管优选);
加("GEOSITE,bahamut", 油管优选);
加("GEOSITE,spotify", 音乐);

// 6. 社交通讯
for (const s of ["telegram", "twitter", "facebook", "instagram", "whatsapp", "discord", "line"]) {
加(`GEOSITE,${s}`, 社交通讯);
}
rules.push(`GEOIP,telegram,${社交通讯},no-resolve`);

// 7. 学校（国外学术站点；自填的学校域名改走 FlClash 附加规则，目标 🎓 国外学校）
加("GEOSITE,category-scholar-!cn", 国外学校);
加("GEOSITE,category-scholar-cn", 国内学校);

// 8. 谷歌（排在国外 AI 后面，Gemini 已被第 3 段认领）
加("GEOSITE,google", 谷歌服务);
rules.push(`GEOIP,google,${谷歌服务},no-resolve`);

// 9. 微软 / 苹果：国内 CDN 部分先直连，其余走各自的组
加("GEOSITE,microsoft@cn", "DIRECT");
加("GEOSITE,apple@cn", "DIRECT");
加("GEOSITE,microsoft", 微软服务);
加("GEOSITE,onedrive", 微软服务);
加("GEOSITE,apple", 苹果服务);

// 10. 开发
加("GEOSITE,github", 开发服务);
// 【v4.1】category-dev 大类（58 个子分类：gitlab / docker /
// jetbrains / stackexchange / golang / pypi 等）一次补齐
加("GEOSITE,category-dev", 开发服务);
// 仓库 / 注册表端点：品牌分类未必收录到端点主机，写死兜底
for (const d of ["registry.npmjs.org", "npmjs.org", "npmjs.com", "files.pythonhosted.org", "registry-1.docker.io", "auth.docker.io", "ghcr.io", "quay.io", "repo.maven.apache.org", "repo1.maven.org", "crates.io", "rubygems.org", "nuget.org", "packagist.org", "deno.land", "unpkg.com", "bitbucket.org", "atlassian.com", "kaggle.com", "proxy.golang.org"]) {
加(`DOMAIN-SUFFIX,${d}`, 开发服务);
}
加("DOMAIN,colab.research.google.com", 开发服务);

// 11. 游戏：国内服直连，国外服走低延迟地区组
加("GEOSITE,category-games@cn", "DIRECT");
加("GEOSITE,category-games", 游戏);

// 12. 大类兜底：国内直连，国外走国外组，没认领的走漏网之鱼
加("GEOSITE,cn", 国内网站);
rules.push(`GEOIP,CN,${国内网站},no-resolve`);
加("GEOSITE,geolocation-!cn", 国外网站);
rules.push(`MATCH,${漏网之鱼}`);

// ---------- 每日规则集（远程拉取，interval 86400 = 每天自动更新） ----------
// 来源与旗舰配置 MihomoProMax 同源：666OS/rules 的 .mrs 集、
// TG-Twilight 的 AWAvenue 广告集、DustinWin 的 fake-ip 过滤集。
// 拉取统一走「🚀 节点选择」，避免在国内直连 GitHub 拉不动。
// 【v4.1 双源并行（v5.4 注释修正）】fakeip-filter、Crypto、
// Tracking 各有两份来源同时启用、取并集——不是主备切换：一
// 份拉不到，另一份照样生效，仅此而已。fakeip-filter 用
// jsDelivr 分支版 + GitHub 原版；Crypto 用 jsDelivr + GitHub
// 原版；Tracking 用 666OS 版 + MetaCubeX 同源集
// （TrackingDailyMeta）。
// AI / 广告集下面有 GEOSITE 同源规则兜底，不重复加源。
if (启用每日规则集) {
const 每日集 = { type: "http", interval: 86400, proxy: "🚀 节点选择" };
config["rule-providers"] = {
...(config["rule-providers"] || {}),
AdsDaily: { ...每日集, behavior: "domain", format: "mrs", url: "https://github.com/666OS/rules/raw/release/mihomo/domain/Advertising.mrs" },
TrackingDaily: { ...每日集, behavior: "domain", format: "mrs", url: "https://github.com/666OS/rules/raw/release/mihomo/domain/Tracking.mrs" },
AWAvenueAds: { ...每日集, behavior: "domain", format: "yaml", url: "https://raw.githubusercontent.com/TG-Twilight/AWAvenue-Ads-Rule/main/Filters/AWAvenue-Ads-Rule-Clash.yaml" },
AIDaily: { ...每日集, behavior: "domain", format: "mrs", url: "https://github.com/666OS/rules/raw/release/mihomo/domain/AI.mrs" },
CryptoDaily: { ...每日集, behavior: "domain", format: "mrs", url: "https://cdn.jsdelivr.net/gh/666OS/rules@release/mihomo/domain/Crypto.mrs" },
CryptoDailyGh: { ...每日集, behavior: "domain", format: "mrs", url: "https://github.com/666OS/rules/raw/release/mihomo/domain/Crypto.mrs" },
TrackingDailyMeta: { ...每日集, behavior: "domain", format: "mrs", url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/tracker.mrs" },
"fakeip-filter": { ...每日集, behavior: "domain", format: "mrs", url: "https://cdn.jsdelivr.net/gh/DustinWin/ruleset_geodata@mihomo-ruleset/fakeip-filter.mrs" },
"fakeip-filter-gh": { ...每日集, behavior: "domain", format: "mrs", url: "https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-ruleset/fakeip-filter.mrs" },
};
}

config.rules = rules;

// ---------- 嗅探：保留订阅原样，不修改（DNS 见 main 开头的处理） ----------

// ---------- 其他全局设置 ----------
config.mode = "rule";
config["unified-delay"] = true;
config["tcp-concurrent"] = true;
config.profile = { "store-selected": true, "store-fake-ip": true};
// 本脚本不改 geox-url；GEOSITE 分类来自 FlClash 自带并自动更新的规则数据库

return config;
}
