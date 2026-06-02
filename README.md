# 跳跃小岛

一个类似“跳一跳”的纯网页小游戏。

## 本机启动

```powershell
node server.js
```

启动后打开：

```text
http://localhost:3000
```

## 发给同一 Wi-Fi 下的人

启动服务器后，把你的电脑局域网 IP 换进下面这个地址：

```text
http://你的电脑IP:3000
```

对方需要和你在同一个 Wi-Fi/局域网里。

## 发给互联网上的人

需要任选一种方式：

- 把项目部署到 GitHub Pages、Vercel、Netlify 等静态托管平台。
- 或者让家里/公司的路由器把公网端口转发到你电脑的 `3000` 端口。
- 或者使用 Cloudflare Tunnel、ngrok 这类隧道工具生成公网链接。
