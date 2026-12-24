# Deploy StarSwap on AWS EC2 or Oracle Cloud

This guide deploys the frontend and backend together on a single Linux VM using Docker Compose. It works on AWS EC2, Oracle Cloud Infrastructure Compute, and most Ubuntu/Debian VMs.

## 1. Create the VM

Use a current Ubuntu LTS image. For a small test deployment, start with at least 2 vCPU and 4 GB RAM. A 1 GB VM is likely to be memory-constrained during image builds and normal operation. Add swap only as a safety net, not as a substitute for RAM.

Assign a stable public IPv4 address. On AWS, use an Elastic IP if the public address must survive instance stop/start. On OCI, reserve and attach a reserved public IP if needed.

## 2. Configure DNS and firewall

Create an A record for your application hostname (for example, `starswap.example.com`) pointing to the VM public IP.

Allow inbound:
- TCP 22 from your own IP or trusted admin network only
- TCP 80 from the internet
- TCP 443 from the internet
- UDP 443 is optional but enables HTTP/3

Do not expose ports 3000, 5000, 5432, or 6379 publicly. Configure both the cloud security group/network security list and the VM firewall (for example, UFW).

Example UFW commands:

```bash
sudo ufw allow from YOUR_ADMIN_IP to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status
```

## 3. Install Docker Engine and Compose

Install Docker Engine and the Compose plugin using the official instructions for your VM operating system:

- [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Docker Compose plugin](https://docs.docker.com/compose/install/linux/)

Verify:

```bash
docker --version
docker compose version
```

## 4. Clone and configure

```bash
git clone https://github.com/PrathamRanka/starswap.git
cd starswap
cp .env.example .env
chmod 600 .env
```

Edit `.env` and set:

- `APP_DOMAIN`: the DNS hostname, without scheme or path
- `FRONTEND_URL`: `https://your-hostname`
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: credentials from your GitHub OAuth application
- `GITHUB_CALLBACK_URL`: `https://your-hostname/api/auth/github/callback`
- `SESSION_SECRET`: a unique random value, for example `openssl rand -base64 48`
- `POSTGRES_PASSWORD`: a long random alphanumeric password
- `METRICS_TOKEN`: optional long random bearer token for the Prometheus endpoint
- `ENCRYPTION_KEY`: optional separate token-encryption key. Do not rotate it without planning to re-encrypt stored GitHub tokens.

The GitHub OAuth application callback URL must exactly match `GITHUB_CALLBACK_URL`. Caddy rewrites this public callback path to the backend's internal `/api/v1/auth/github/callback` route. The callback is served on the same public origin as the frontend.

Do not commit `.env` or paste production secrets into issues, logs, or chat.

## 5. Build and start

```bash
docker compose config
docker compose up --build -d
docker compose ps
```

Caddy obtains and renews the TLS certificate automatically after DNS resolves to the VM and ports 80/443 are reachable. Check logs if certificate issuance is delayed:

```bash
docker compose logs -f caddy
docker compose logs -f backend
```

Open `https://your-hostname`. Verify `https://your-hostname/health/live` and `https://your-hostname/health/ready`.

The backend applies committed Prisma migrations during startup. Do not run `prisma db push` or `prisma migrate dev` against production.

## 6. Updates and rollback

For a source-based deployment, pull the intended release and rebuild:

```bash
git pull --ff-only
docker compose up --build -d
docker compose ps
docker compose logs --tail=200 backend
```

For prebuilt images, publish a version tag such as `v1.2.0` and set `GHCR_OWNER` in the VM's `.env`. The `Publish Container Images` workflow builds and pushes both images. If you configured the optional VM deployment secrets, the `Deploy VM` workflow pulls the immutable commit-tagged images and restarts the stack. See [release workflow setup](../operations/reliability-security-release.md).

Before upgrading, take a database backup using the [operations runbook](../operations/runbook.md). Keep the previous Git commit/tag available for rollback. If a migration is destructive or irreversible, plan a compatible application/database rollout rather than assuming an image rollback will restore the old schema.

## 7. Cloud-specific notes

### AWS EC2

- Attach an Elastic IP or use a stable DNS target.
- Add inbound rules for SSH (restricted), HTTP, and HTTPS in the instance security group.
- Use an EBS volume with adequate capacity for Docker images, logs, and PostgreSQL data.
- Consider AWS RDS and ElastiCache when moving beyond a single-VM deployment.

### Oracle Cloud Infrastructure

- Assign a reserved public IP to the compute instance when a stable address is required.
- Add ingress rules to the VCN security list or network security group for TCP 80/443 and restricted SSH.
- Ensure the instance subnet route table and internet gateway permit inbound/outbound traffic.
- OCI images may use different default firewall tooling. Check both the OCI network rules and the guest OS firewall.
- Consider OCI managed PostgreSQL-compatible services or an external Redis provider for a larger deployment.

## Troubleshooting

- **Caddy cannot issue a certificate:** check DNS A/AAAA records, remove stale AAAA records, and verify inbound TCP 80/443.
- **Backend stays unhealthy:** inspect `docker compose logs backend database redis`; verify database startup and the `DATABASE_URL` generated by Compose.
- **GitHub login fails:** check the OAuth callback URL character-for-character and confirm the GitHub client credentials.
- **Login redirects but session is missing:** keep the callback and frontend on the same public origin. Avoid deploying the API on an unrelated hostname without designing cross-site cookie settings.
- **Out of memory during build:** build images on a larger machine or use prebuilt images from a registry, then deploy those images to the VM.
- **Disk usage grows:** inspect `docker system df` and configure log rotation/retention before pruning unused images.

See [the operations runbook](../operations/runbook.md) for backups, restore, and maintenance.
