## 下载 docker

```bash
# 1. 更新包索引、安装依赖
sudo apt update
sudo apt install -y ca-certificates curl

# 2. 创建密钥目录、导入阿里云docker gpg密钥
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

# 3. 添加阿里云docker源
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://mirrors.aliyun.com/docker-ce/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 4. 更新源并安装docker + compose插件
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 5. 开机自启
sudo systemctl enable --now docker

# 6. 把ubuntu用户加入docker组（免sudo）
sudo usermod -aG docker ubuntu
# 验证
docker --version
docker compose version
# 装好之后，配置镜像加速（拉 mysql/nginx 镜像更快）
sudo mkdir -p /etc/docker
sudo tee /etc/docker/daemon.json <<'EOF'
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://hub-mirror.c.163.com"
  ]
}
EOF
sudo systemctl daemon-reload
sudo systemctl restart docker
```

## 创建项目目录文件

```bash
# 目录
sudo mkdir -p ./opt/docker/lan
# 把目录权限给到ubuntu用户，你不用sudo编辑文件
sudo chown -R ubuntu:ubuntu /opt/docker/lan
# 进入目录
cd /opt/docker/lan
# 新建docker-compose.yml
vim docker-compose.yml
MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
ports:
  - "${MYSQL_PORT}:3306"
# 编辑
nano .env
MYSQL_ROOT_PASSWORD=lancunpan3314..
MYSQL_PORT=3306
NODE_PORT1=3000
NODE_PORT2=8001
# 如果你不想用默认 `.env` 文件名，想用别的名字，启动时加参数：`docker compose --env-file xxx.env up -d`
```

## 创建文件目录

```bash
sudo mkdir -p /data/mysql
sudo mkdir -p /data/nginx/conf/conf.d
sudo mkdir -p /data/nginx/log
sudo mkdir -p /data/nginx/html
sudo mkdir -p /data/nginx/cert
sudo mkdir -p /data/nginx/download
mkdir -p ~/myapp
# 创建 nginx.conf 主配置文件（必须！）
sudo touch /data/nginx/conf/nginx.conf
sudo chown -R ubuntu:ubuntu /data
# 编辑nginx.conf
nano /data/nginx/conf/nginx.conf
# 把/data整个目录归属给ubuntu用户，避免挂载权限拒绝
sudo chown -R ubuntu:ubuntu /data
# 重新连接ssh，查看验证权限
docker ps
# 正常启动
cd /opt/docker/lan
# 重新加载配置、重建并启动变更的容器
docker compose up -d
# 单独重启某一个服务（比如只改了 nginx，不想重启 mysql、node）
# 只重启nginx
docker compose up -d nginx
# 只重启node
docker compose up -d node18-app
# 重载 nginx 配置
docker compose exec nginx nginx -s reload
# 全部停止
docker compose down
```

1. nginx.conf内容，`Ctrl+O` 保存，`Ctrl+X` 退出

```bash
user  nginx;
worker_processes  auto;

error_log  /var/log/nginx/error.log warn;
pid        /var/run/nginx.pid;

events {
    worker_connections  1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                      '$status $body_bytes_sent "$http_referer" '
                      '"$http_user_agent" "$http_x_forwarded_for"';

    access_log  /var/log/nginx/access.log  main;

    sendfile        on;
    keepalive_timeout  65;

    # 加载conf.d下面所有站点配置
    include /etc/nginx/conf.d/*.conf;
}

```

## docker compose 命令

```bash
# 看全部日志
docker compose logs -f
# 单独看nginx日志
docker compose logs nginx
# 进入node
docker compose exec node18-app bash
sudo docker compose exec nginx tail -f /var/log/nginx/error.log

```

2. 规范

```bash
# 【1】编排文件（yml、.env环境变量）：放在 /opt/业务标识/
/opt/lan/
├── docker-compose.yml      # 编排文件
├── .env                    # 环境变量（数据库密码、端口、域名，不要硬写密码在yml）
├── README.md               # 启动说明、维护文档
```

3. 开启防火墙
