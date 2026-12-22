const express = require('express');
const cors = require('cors');
const axios = require('axios');
const cheerio = require('cheerio');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Menampilkan halaman website utama (index.html)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Endpoint utama untuk mengambil data produk dari URL
app.post('/api/scrape', async (req, res) => {
    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ success: false, error: 'URL produk wajib diisi!' });
    }

    try {
        const { data: html } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
            },
            timeout: 15000
        });

        const $ = cheerio.load(html);

        // Ambil judul & deskripsi dari Meta Tags
        const title =
            $('meta[property="og:title"]').attr('content') ||
            $('title').text().trim() ||
            'Tanpa Judul';

        const description =
            $('meta[property="og:description"]').attr('content') ||
            $('meta[name="description"]').attr('content') ||
            'Tidak ada deskripsi tersedia.';

        // Ambil gambar produk
        const images = [];
        const ogImage = $('meta[property="og:image"]').attr('content');
        if (ogImage) images.push(ogImage);

        $('img').each((_, el) => {
            const src = $(el).attr('src') || $(el).attr('data-src');
            if (src && src.startsWith('http') && !src.includes('avatar') && !src.includes('icon')) {
                images.push(src);
            }
        });

        // Ambil video jika tersedia
        const video =
            $('meta[property="og:video"]').attr('content') ||
            $('meta[property="og:video:url"]').attr('content') ||
            $('video source').attr('src') ||
            $('video').attr('src') ||
            null;

        res.json({
            success: true,
            data: {
                title,
                description,
                images: [...new Set(images)].slice(0, 15),
                video
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Gagal mengambil data: ' + error.message
        });
    }
});

// Endpoint proxy gambar agar tidak terkena blokir hotlink/CORS
app.get('/api/image-proxy', async (req, res) => {
    const imgUrl = req.query.url;
    if (!imgUrl) return res.status(400).send('URL gambar kosong');

    try {
        const response = await axios.get(imgUrl, {
            responseType: 'arraybuffer',
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 15000
        });
        res.set('Content-Type', response.headers['content-type'] || 'image/jpeg');
        res.send(response.data);
    } catch (err) {
        res.status(404).send('Gagal memuat gambar');
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server dropship berjalan di port ${PORT}`));
