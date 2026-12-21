const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, VoiceConnectionStatus, entersState, getVoiceConnection } = require('@discordjs/voice');
const express = require('express');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates]
});

const app = express();
const PORT = process.env.PORT || 2000;

app.get('/', (req, res) => {
  res.send(`<h1>24H Voice Online</h1><p>${new Date().toLocaleString()}</p>`);
});

app.listen(PORT, () => console.log(`[Server] Running on port ${PORT}`));

const TOKEN = process.env.token;
const CHANNEL_ID = process.env.channel;
const GUILD_ID = process.env.guild;

if (!TOKEN || !CHANNEL_ID || !GUILD_ID) {
  console.error('Error: Missing environment variables');
  process.exit(1);
}

let isJoining = false;

async function joinVoice() {
  if (isJoining) return;
  isJoining = true;
  try {
    const guild = client.guilds.cache.get(GUILD_ID);
    if (!guild) throw new Error('Guild not found');

    const existing = getVoiceConnection(GUILD_ID);
    if (existing) existing.destroy();

    const connection = joinVoiceChannel({
      channelId: CHANNEL_ID,
      guildId: GUILD_ID,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 25000);
    console.log('[Success] In voice channel');

    connection.on('stateChange', (o, n) => {
      if (n.status === VoiceConnectionStatus.Disconnected) joinVoice();
    });
    connection.on('error', (e) => console.log('[Voice Error] ' + e.message));
  } catch (e) {
    console.log('[Error] ' + e.message);
    setTimeout(() => { isJoining = false; joinVoice(); }, 20000);
    return;
  }
  isJoining = false;
}

client.once('ready', () => {
  console.log('Logged in as: ' + client.user.tag);
  setTimeout(joinVoice, 4000);
});

client.login(TOKEN).catch((err) => {
  console.error('Login failed: ' + err.message);
  process.exit(1);
});
