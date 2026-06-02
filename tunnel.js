const localtunnel = require("localtunnel");

(async () => {
  const tunnel = await localtunnel({
    port: 3000,
    local_host: "127.0.0.1",
  });

  console.log(`公网链接：${tunnel.url}`);

  tunnel.on("close", () => {
    console.log("公网隧道已关闭");
  });
})();
