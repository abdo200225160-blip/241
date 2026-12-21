const { Client } = require('discord.js-selfbot-v13');
const { joinVoiceChannel, VoiceConnectionStatus, entersState } = require('@discordjs/voice');
const express = require("express");

const client = new Client({
  checkUpdate: false,
  autoRedeemNitro: false,
  captchaService: null
});

const app = express();

// Keep-alive (مهم لمنصات مثل Render / Railway / Replit)
app.listen(process.env.PORT || 2000, () => {
  console.log('Server is running on port', process.env.PORT || 2000);
});

app.get('/', (req, res) => {
  res.send(`<center><h1>24H Voice Online</h1><p>${new Date().toLocaleString()}</p></center>`);
});

// ========== المتغيرات ==========
const TOKEN = process.env.token;
const CHANNEL_ID = process.env.channel;
const GUILD_ID = process.env.guild;

if (!TOKEN || !CHANNEL_ID || !GUILD_ID) {
  console.error('❌ تأكد من وجود المتغيرات: token + channel + guild');
  process.exit(1);
}

// ========== حالة الاتصال ==========
let voiceConnection = null;
let isJoining = false;
let reconnectAttempts = 0;
const MAX_RECONNECT_DELAY = 60000; // أقصى تأخير 60 ثانية

function getReconnectDelay() {
  // تأخير تدريجي: 5 ث → 10 ث → 20 ث → ... لحد 60 ث
  const delay = Math.min(5000 * Math.pow(2, reconnectAttempts), MAX_RECONNECT_DELAY);
  return delay;
}

async function joinVoice(force = false) {
  if (isJoining) return;
  isJoining = true;

  try {
    // إذا الاتصال موجود وشغال وما نبغى نجبره
    if (!force && voiceConnection && 
        voiceConnection.state.status !== VoiceConnectionStatus.Destroyed &&
        voiceConnection.state.status !== VoiceConnectionStatus.Disconnected) {
      isJoining = false;
      return;
    }

    // تدمير الاتصال القديم بأمان
    if (voiceConnection) {
      try {
        voiceConnection.removeAllListeners();
        voiceConnection.destroy();
      } catch (e) {}
      voiceConnection = null;
    }

    const channel = await client.channels.fetch(CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== 'GUILD_VOICE' && channel.type !== 2) {
      console.log('❌ الروم غير موجود أو مو روم صوتي');
      isJoining = false;
      scheduleReconnect();
      return;
    }

    console.log(`[${new Date().toLocaleTimeString()}] جاري الدخول للروم...`);

    voiceConnection = joinVoiceChannel({
      channelId: channel.id,
      guildId: GUILD_ID,
      selfMute: true,      // أفضل للاستقرار (Mute)
      selfDeaf: true,      // أفضل للاستقرار (Deaf)
      adapterCreator: channel.guild.voiceAdapterCreator,
      group: client.user.id  // مهم للـ selfbot
    });

    // استماع لحالات الاتصال
    voiceConnection.on('stateChange', (oldState, newState) => {
      console.log(`[Voice] ${oldState.status} → ${newState.status}`);

      if (newState.status === VoiceConnectionStatus.Disconnected) {
        console.log('⚠️ انقطع الاتصال الصوتي');
        try {
          voiceConnection.destroy();
        } catch {}
        voiceConnection = null;
        scheduleReconnect();
      }

      if (newState.status === VoiceConnectionStatus.Destroyed) {
        voiceConnection = null;
        scheduleReconnect();
      }
    });

    voiceConnection.on('error', (error) => {
      console.log('خطأ في الاتصال الصوتي:', error.message);
    });

    // انتظار حتى يصبح Ready
    await entersState(voiceConnection, VoiceConnectionStatus.Ready, 20_000);
    
    console.log(`✅ [${new Date().toLocaleTimeString()}] دخل الروم بنجاح`);
    reconnectAttempts = 0; // إعادة تعيين المحاولات بعد نجاح

  } catch (error) {
    console.log('❌ فشل الدخول:', error.message);
    voiceConnection = null;
    scheduleReconnect();
  }

  isJoining = false;
}

function scheduleReconnect() {
  if (isJoining) return;

  reconnectAttempts++;
  const delay = getReconnectDelay();
  
  console.log(`🔄 إعادة المحاولة بعد ${delay / 1000} ثانية (محاولة ${reconnectAttempts})`);
  
  setTimeout(() => {
    joinVoice(true);
  }, delay);
}

// 
