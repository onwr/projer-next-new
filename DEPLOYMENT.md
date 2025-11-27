# 🚀 Ubuntu 22 VPS Deployment Rehberi

## 1. VPS'e Bağlanma

```bash
ssh root@your-vps-ip
# veya
ssh kullanici@your-vps-ip
```

## 2. Sistem Güncelleme ve Gerekli Paketlerin Kurulumu

```bash
# Sistem güncelleme
sudo apt update && sudo apt upgrade -y

# Node.js 20.x kurulumu (Next.js 16 için gerekli)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Node.js versiyonunu kontrol et
node -v  # v20.x.x olmalı
npm -v

# MySQL kurulumu
sudo apt install -y mysql-server

# MySQL güvenlik ayarları
sudo mysql_secure_installation

# Git kurulumu (eğer yoksa)
sudo apt install -y git

# PM2 kurulumu (process manager)
sudo npm install -g pm2

# Nginx kurulumu (reverse proxy için)
sudo apt install -y nginx

# UFW firewall kurulumu ve ayarları
sudo apt install -y ufw
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 3. MySQL Veritabanı Kurulumu

```bash
# MySQL'e bağlan
sudo mysql -u root -p

# Veritabanı oluştur
CREATE DATABASE projer_com CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Yeni kullanıcı oluştur (opsiyonel, güvenlik için)
CREATE USER 'projer_user'@'localhost' IDENTIFIED BY 'güçlü-şifre-buraya';
GRANT ALL PRIVILEGES ON projer_com.* TO 'projer_user'@'localhost';
FLUSH PRIVILEGES;

# Çıkış
EXIT;
```

## 4. Projeyi GitHub'dan Çekme

```bash
# Proje klasörüne git
cd /var/www  # veya istediğiniz bir klasör
# veya
cd ~

# GitHub'dan clone et
git clone https://github.com/kullanici-adi/projer-next.git
# veya SSH ile:
# git clone git@github.com:kullanici-adi/projer-next.git

# Proje klasörüne gir
cd projer-next
```

## 5. Environment Variables (.env) Dosyası Oluşturma

```bash
# .env dosyası oluştur
nano .env
```

Aşağıdaki içeriği ekleyin (değerleri kendi bilgilerinizle değiştirin):

```env
# Database
DATABASE_URL="mysql://projer_user:güçlü-şifre-buraya@localhost:3306/projer_com"
# veya root kullanıyorsanız:
# DATABASE_URL="mysql://root:mysql-root-şifresi@localhost:3306/projer_com"

# NextAuth
NEXTAUTH_URL="https://projer.store"
# veya domain yoksa IP:
# NEXTAUTH_URL="http://your-vps-ip"

# NextAuth Secret (güçlü bir random string oluşturun)
NEXTAUTH_SECRET="super-secret-random-key-minimum-32-characters-change-this"

# ImgBB API Key
IMGBB_API_KEY="d31794837252249df832c8f59cf80110"

# Bunny CDN
BUNNY_CDN_URL="https://storage.bunnycdn.com/projer-files/"
BUNNY_API_KEY="dee7ada6-2667-4f00-b5fdeee67983-1970-4ddf"
BUNNY_PULL_ZONE="https://projer-files.b-cdn.net"

# Node Environment
NODE_ENV="production"
```

**NEXTAUTH_SECRET oluşturma:**
```bash
openssl rand -base64 32
```

Dosyayı kaydet: `Ctrl+O`, `Enter`, `Ctrl+X`

## 6. Bağımlılıkları Kurma ve Build

```bash
# Bağımlılıkları kur
npm install

# Prisma client generate
npx prisma generate

# Database migration
npx prisma db push

# Production build
npm run build
```

## 7. PM2 ile Uygulamayı Başlatma

```bash
# PM2 ecosystem dosyası oluştur (opsiyonel)
nano ecosystem.config.js
```

Ecosystem dosyası içeriği:
```javascript
module.exports = {
  apps: [{
    name: 'projer-next',
    script: 'npm',
    args: 'start',
    cwd: '/var/www/projer-next', // veya proje yolunuz
    instances: 1,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G'
  }]
};
```

**PM2 ile başlatma:**
```bash
# Basit başlatma
pm2 start npm --name "projer-next" -- start

# veya ecosystem dosyası ile
pm2 start ecosystem.config.js

# PM2'yi sistem başlangıcında otomatik başlat
pm2 startup
pm2 save

# Durumu kontrol et
pm2 status
pm2 logs projer-next
```

## 8. Nginx Reverse Proxy Kurulumu

```bash
# Nginx config dosyası oluştur
sudo nano /etc/nginx/sites-available/projer-next
```

Nginx config içeriği:
```nginx
server {
    listen 80;
    server_name projer.store www.projer.store;
    # veya IP kullanıyorsanız:
    # server_name your-vps-ip;

    # SSL için (Let's Encrypt sonrası)
    # listen 443 ssl;
    # ssl_certificate /etc/letsencrypt/live/projer.store/fullchain.pem;
    # ssl_certificate_key /etc/letsencrypt/live/projer.store/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Static dosyalar için (opsiyonel)
    location /_next/static {
        proxy_pass http://localhost:3000;
        proxy_cache_valid 200 60m;
        add_header Cache-Control "public, immutable";
    }
}
```

**Nginx'i aktif et:**
```bash
# Symbolic link oluştur
sudo ln -s /etc/nginx/sites-available/projer-next /etc/nginx/sites-enabled/

# Default config'i kaldır (opsiyonel)
sudo rm /etc/nginx/sites-enabled/default

# Nginx config test et
sudo nginx -t

# Nginx'i yeniden başlat
sudo systemctl restart nginx

# Nginx'i otomatik başlat
sudo systemctl enable nginx
```

## 9. SSL Sertifikası (Let's Encrypt) - Opsiyonel ama Önerilir

```bash
# Certbot kurulumu
sudo apt install -y certbot python3-certbot-nginx

# SSL sertifikası al
sudo certbot --nginx -d projer.store -d www.projer.store

# Otomatik yenileme test et
sudo certbot renew --dry-run
```

## 10. Firewall Ayarları

```bash
# Gerekli portları aç
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Firewall durumunu kontrol et
sudo ufw status
```

## 11. Log Kontrolü ve Hata Ayıklama

```bash
# PM2 logları
pm2 logs projer-next

# Nginx logları
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log

# MySQL logları
sudo tail -f /var/log/mysql/error.log

# Sistem logları
journalctl -u nginx -f
```

## 12. Güncelleme İşlemi (GitHub'dan yeni değişiklikler geldiğinde)

```bash
cd /var/www/projer-next  # veya proje yolunuz

# Değişiklikleri çek
git pull origin main  # veya master

# Bağımlılıkları güncelle
npm install

# Prisma migration (eğer schema değiştiyse)
npx prisma generate
npx prisma db push

# Build
npm run build

# PM2'yi yeniden başlat
pm2 restart projer-next
```

## 13. Yedekleme (Önemli!)

```bash
# MySQL yedekleme scripti oluştur
nano /root/backup-mysql.sh
```

Backup script içeriği:
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/root/backups"
mkdir -p $BACKUP_DIR

# MySQL yedekleme
mysqldump -u projer_user -p'güçlü-şifre-buraya' projer_com > $BACKUP_DIR/projer_com_$DATE.sql

# Eski yedekleri sil (30 günden eski)
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/projer_com_$DATE.sql"
```

```bash
# Script'i çalıştırılabilir yap
chmod +x /root/backup-mysql.sh

# Cron job ekle (her gün saat 02:00'de)
crontab -e
# Şu satırı ekle:
# 0 2 * * * /root/backup-mysql.sh
```

## 14. Performans Optimizasyonu

```bash
# PM2 cluster mode (çoklu instance)
pm2 delete projer-next
pm2 start ecosystem.config.js --instances max

# Node.js memory limit
export NODE_OPTIONS="--max-old-space-size=2048"
```

## 15. Sorun Giderme

### Uygulama başlamıyor:
```bash
# PM2 logları kontrol et
pm2 logs projer-next --lines 100

# Port kullanımda mı kontrol et
sudo netstat -tulpn | grep 3000

# .env dosyası var mı kontrol et
cat .env
```

### Database bağlantı hatası:
```bash
# MySQL servisini kontrol et
sudo systemctl status mysql

# MySQL'e bağlanmayı test et
mysql -u projer_user -p projer_com
```

### Nginx 502 hatası:
```bash
# Next.js uygulaması çalışıyor mu kontrol et
pm2 status

# Port 3000 dinleniyor mu kontrol et
curl http://localhost:3000
```

## 16. Güvenlik Kontrolleri

```bash
# .env dosyasının izinlerini kontrol et
chmod 600 .env

# Git'te .env dosyasının commit edilmediğinden emin ol
git check-ignore .env

# MySQL root şifresini değiştir
sudo mysql_secure_installation
```

## Hızlı Komutlar Özeti

```bash
# Uygulamayı başlat
pm2 start npm --name "projer-next" -- start

# Uygulamayı durdur
pm2 stop projer-next

# Uygulamayı yeniden başlat
pm2 restart projer-next

# Uygulama durumunu kontrol et
pm2 status

# Logları görüntüle
pm2 logs projer-next

# Nginx'i yeniden başlat
sudo systemctl restart nginx

# MySQL'i yeniden başlat
sudo systemctl restart mysql
```

## Destek

Sorun yaşarsanız:
1. PM2 loglarını kontrol edin: `pm2 logs projer-next`
2. Nginx loglarını kontrol edin: `sudo tail -f /var/log/nginx/error.log`
3. .env dosyasındaki değerleri kontrol edin
4. Database bağlantısını test edin

