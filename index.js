const { Client } = require('discord.js-selfbot-v13');
const { joinVoiceChannel, VoiceConnectionStatus, entersState } = require('@discordjs/voice');
const express = require("express");

const client = new Client({
  checkUpdate: false
});

const app = express();
app.listen(process.env.PORT || 2000, () => {
  console.log("Server running");
});
app.get("/", (req, res) => {
  res.send("<h1>24H Voice Online</h1>");
});

const TOKEN = process.env.token;
const CHANNEL_ID = process.env.channel;
const GUILD_ID = process.env.guild;

console.log("===== Checking ENV =====");
console.log("Token exists:", !!TOKEN);
console.log("Channel ID:", CHANNEL_ID);
console.log("Guild ID:", GUILD_ID);

if (!TOKEN || !CHANNEL_ID || !GUILD_ID) {
  console.error("❌ واحد من المتغيرات ناقص (token / channel / guild)");
  process.exit(1);
}

let voiceConnection = null;
let isJoining = false;

async function joinVoice() {
  if (isJoining) {
    console.log("⏳ جاري محاولة دخول سابقة، ننتظر...");
    return;
  }
  isJoining = true;

  try {
    console.log("🔍 جاري جلب الروم...");

    // نجلب الروم
    const channel = await client.channels.fetch(CHANNEL_ID).catch(err => {
      console.log("❌ فشل جلب الروم:", err.message);
      return null;
    });

    if (!channel) {
      console.log("❌ الروم غير موجود أو الآيدي غلط");
      isJoining = false;
      return;
    }

    console.log("✅ الروم موجود:", channel.name);
    console.log("نوع الروم:", channel.type);

    // نوع الروم الصوتي = 2
    if (channel.type !== 2 && channel.type !== "GUILD_VOICE") {
      console.log("❌ هذا مو روم صوتي! نوعه:", channel.type);
      isJoining = false;
      return;
    }

    // نتأكد من الجيلد
    const guild = channel.guild || await client.guilds.fetch(GUILD_ID).catch(() => null);
    if (!guild) {
      console.log("❌ السيرفر غير موجود أو الحساب مو موجود فيه");
      isJoining = false;
      return;
    }

    console.log("✅ السيرفر:", guild.name);

    // ندمر الاتصال القديم لو موجود
    if (voiceConnection) {
      try {
        voiceConnection.destroy();
      } catch {}
      voiceConnection = null;
    }

    console.log("🎙️ جاري الدخول للروم...");

    voiceConnection = joinVoiceChannel({
      channelId: CHANNEL_ID,
      guildId: GUILD_ID,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    // نتابع حالة الاتصال
    voiceConnection.on("stateChange", (oldState, newState) => {
      console.log(`🔄 Voice State: ${oldState.status} → ${newState.status}`);
    });

    voiceConnection.on("error", (error) => {
      console.log("❌ خطأ في الاتصال الصوتي:", error.message);
    });

    // ننتظر لين يصير Ready
    await entersState(voiceConnection, VoiceConnectionStatus.Ready, 20000);

    console.log("✅✅ دخل الروم بنجاح!");

  } catch (error) {
    console.log("❌ فشل الدخول للروم:");
    console.log(error);
    voiceConnection = null;
  }

  isJoining = false;
}

client.on("ready", async () => {
  console.log("=================================");
  console.log(`✅ مسجل دخول: ${client.user.tag}`);
  console.log(`🆔 User ID: ${client.user.id}`);
  console.log("=================================");

  // ننتظر شوية عشان الكاش يتحمل
  setTimeout(() => {
    joinVoice();
  }, 5000);
});

client.on("error", (err) => {
  console.log("Client Error:", err.message);
});

// إعادة محاولة كل دقيقة لو مو داخل
setInterval(() => {
  if (!voiceConnection || voiceConnection.state.status === VoiceConnectionStatus.Destroyed) {
    console.log("🔁 إعادة محاولة الدخول...");
    joinVoice();
  }
}, 60000);

client.login(TOKEN).catch(err => {
  console.error("❌ فشل تسجيل الدخول بالتوكين:");
  console.error(err.message);
});
