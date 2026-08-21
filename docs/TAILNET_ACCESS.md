# 私人 Tailnet 部署／Private Tailnet deployment

## 用途

DGX Spark 狀態中心可以在無頭 DGX Spark 上長期運行，再透過 Tailscale Serve 提供一個私人 HTTPS 網址。你可以在家中、外出或使用行動網絡時，從已獲授權的手機、Mac 或 Windows 電腦開啟狀態中心。

這個網址不是公開於互聯網的網站。它只對 Tailnet 內獲存取權限的使用者與裝置開放。本項目不建議使用 Tailscale Funnel，因為應用程式本身沒有帳戶登入層。

## Purpose

DGX Spark Status Center can run continuously on a headless DGX Spark while Tailscale Serve provides a private HTTPS address. You can open the dashboard from an authorized phone, Mac, or Windows PC at home or away from home.

The address is not public on the internet. It is available only to users and devices permitted by the tailnet access policy. Tailscale Funnel is not recommended because the application intentionally has no account-login layer.

## 建議架構／Recommended architecture

```text
Authorized phone / Mac / Windows
                |
        encrypted tailnet
                |
      Tailscale Serve (HTTPS)
                |
       127.0.0.1:8787
                |
   DGX Spark Status Center
                |
 read-only /proc, /sys, nvidia-smi
```

## 設定步驟／Setup

1. Install Tailscale on the DGX Spark and every device that should view the dashboard.
2. Sign the devices into the same tailnet and confirm that its access policy permits the connection.
3. Keep the status center bound to loopback:

   ```sh
   GB10_BIND=127.0.0.1 GB10_PORT=8787 npm start
   ```

4. Publish the loopback service privately:

   ```sh
   sudo tailscale serve --bg http://127.0.0.1:8787
   tailscale serve status
   ```

5. Open the reported `https://<machine>.<tailnet>.ts.net/` address from an authorized device.

The `--bg` configuration persists across Tailscale and device restarts until it is disabled. Exact permissions for running `tailscale serve` depend on the Tailscale operator configuration of the machine.

## 安全邊界／Security boundary

- Keep the application bound to `127.0.0.1`; do not publish port `8787` directly to the internet.
- Use Tailnet access policies to decide which users and devices can connect.
- Do not use Funnel unless a separate authenticated reverse proxy is added.
- The dashboard remains read-only: every HTTP mutation method returns `405`.
- Aggregate history can include model display names. Treat access to the dashboard as access to operational metadata about the DGX Spark.

Official references: [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve), [What is a tailnet?](https://tailscale.com/docs/concepts/tailnet), and [Tailscale HTTPS](https://tailscale.com/docs/how-to/set-up-https-certificates).

