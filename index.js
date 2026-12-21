const { Client } = require('discord.js-selfbot-v13');
const { joinVoiceChannel, VoiceConnectionStatus, entersState, getVoiceConnection } = require('@discordjs/voice');
const express = require('express');

const client = new Client({
  checkUpdate: false,
  autoRedeemNitro: false
});

const app = express();
const PORT = process.env.PORT || 2000;

app.get('/', (req, res) => {
  res.send(`<h1>24H Voice Online</h1><p>${new Date().toLocaleString('ar-EG')}</p>`);
});

app.listen(PORT, () => {
  console.log(`[Server] Running on port ${PORT}`);
});

// ====================== المتغيرات ======================
const TOKEN = process.env.token;
const CHANNEL_ID = process.env.channel;
const GUILD_ID = process.env.guild;

if (!TOKEN || !CHANNEL_ID || !GUILD_ID) {
  console.error('❌ خطأ: تأكد من وجود المتغيرات التالية:');
  console.error('token - channel - guild');
  process.exit(1);
}

console.log('[ENV] Token:', TOKEN ? '✅ موجود' : '❌ ناقص');
console.log('[ENV] Channel:', CHANNEL_ID);
console.log('[ENV] Guild:', GUILD_ID);

// ====================== حالة الاتصال ======================
let isJoining = false;
let reconnectTimeout = null;

function clearReconnect() {
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
}

function scheduleReconnect(delay = 15000) {
  clearReconnect();
  console.log(`[Reconnect] إعادة المحاولة بعد ${delay / 1000} ثانية...`);
  reconnectTimeout = setTimeout(() => {
    joinVoice(true);
  }, delay);
}

async function joinVoice(force = false) {
  if (isJoining) {
    console.log('[Voice] محاولة دخول جارية بالفعل...');
    return;
  }

  isJoining = true;
  clearReconnect();

  try {
    // نتأكد إن الحساب جاهز
    if (!client.isReady()) {
      console.log('[Voice] الحساب لسه مو جاهز');
      isJoining = false;
      scheduleReconnect(10000);
      return;
    }

    // نجيب الروم
    const channel = await client.channels.fetch(CHANNEL_ID).catch(() => null);

    if (!channel) {
      console.log('❌ الروم غير موجود أو 
