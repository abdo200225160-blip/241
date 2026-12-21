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
  res.send(`<h1>24H Voice Online</h1><p>${new Date().toLocaleString()}</p>`);
});

app.listen(PORT, () => {
  console.log(`[Server] Running on port ${PORT}`);
});

// ====================== ENV ======================
const TOKEN = process.env.token;
const CHANNEL_ID = process.env.channel;
const GUILD_ID = process.env.guild;

if (!TOKEN || !CHANNEL_ID || !GUILD_ID) {
  console.error('Error: Missing environment variables (token, channel, guild)');
  process.exit(1);
}

console.log('[ENV] Token: ' + (TOKEN ? 'OK' : 'Missing'));
console.log('[ENV] Channel: ' + CHANNEL_ID);
console.log('[ENV] Guild: ' + GUILD_ID);

// ====================== State ======================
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
  console.log('[Reconnect] Retrying in ' + (delay / 1000) + ' seconds...');
  reconnectTimeout = setTimeout(() => {
    joinVoice(true);
  }, delay);
}

async function joinVoice(force = false) {
  if (isJoining) {
    console.log('[Voice] Already trying to join...');
    return;
  }

  isJoining = true;
  clearReconnect();

  try {
    if (!client.isReady()) {
      console.log('[Voice] Client not ready yet');
      isJoining = false;
      scheduleReconnect(10000);
      return;
    }

    const channel = await client.channels.fetch(CHANNEL_ID).catch(() => null);

    if (!channel) {
      console.log('[Error] Channel not found or invalid ID');
      isJoining = false;
      scheduleReconnect(30000);
      return;
    }

    if (channel.type !== 2) {
      console.log('[Error] This is not a voice channel. Type: ' + channel.type);
      isJoining = false;
      return;
    }

    const guild = channel.guild;
    if (!guild) {
      console.log('[Error] Guild not found or account is not in the server');
      isJoining = false;
      scheduleReconnect(30000);
      return;
    }

    // Destroy old connection if exists
    const existing = getVoiceConnection(GUILD_ID);
    if (existing) {
      try {
        existing.destroy();
      } catch (e) {}
    }

    console.log('[Voice] Joining channel: ' + channel.name);

    const connection = joinVoiceChannel({
      channelId: CHANNEL_ID,
      guildId: GUILD_ID,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true,
      group: client.user.id
    });

    connection.on('stateChange', (oldState, newState) => {
      console.log('[Voice State] ' + oldState.status + ' -> ' + newState.status);

      if (newState.status === VoiceConnectionStatus.Ready) {
        console.log('[Success] Successfully joined and ready');
      }

      if (newState.status === VoiceConnectionStatus.Disconnected ||
          newState.status === VoiceConnectionStatus.Destroyed) {
        console.log('[Warning] Voice connection lost');
        scheduleReconnect(12000);
      }
    });

    connection.on('error', (error) => {
      console.log('[Voice Error] ' + error.message);
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 25000);
    console.log('[Success] ' + client.user.tag + ' is now in the voice channel');

  } catch (error) {
    console.log('[Error] Failed to join: ' + error.message);
    scheduleReconnect(20000);
  } finally {
    isJoining = false;
  }
}

// ====================== Client Events ======================
client.on('ready', () => {
  console.log('========================================');
  console.log('Logged in as: ' + client.user.tag);
  console.log('User ID: ' + client.user.id);
  console.log('========================================');

  setTimeout(() => {
    joinVoice(true);
  }, 4000);
});

client.on('error', (err) => {
  console.log('[Client Error] ' + err.message);
});

client.on('shardDisconnect', () => {
  console.log('[Client] Disconnected from Discord');
});

// Check every 60 seconds
setInterval(() => {
  const connection = getVoiceConnection(GUILD_ID);

  if (!connection ||
      connection.state.status === VoiceConnectionStatus.Destroyed ||
      connection.state.status === VoiceConnectionStatus.Disconnected) {

    if (!isJoining) {
      console.log('[Check] No active connection -> Rejoining');
      joinVoice(true);
    }
  }
}, 60000);

// ====================== Start ======================
client.login(TOKEN).catch((err) => {
  console.error('Login failed: ' + err.message);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.log('[Unhandled] ' + reason);
});

process.on('uncaughtException', (err) => {
  console.log('[Exception] ' + err.message);
});
