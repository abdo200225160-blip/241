const { Client, GatewayIntentBits, Events } = require('discord.js');
const {
  joinVoiceChannel,
  getVoiceConnection,
  entersState,
  VoiceConnectionStatus,
} = require('@discordjs/voice');
const express = require('express');

const app = express();
app.get('/', (req, res) => res.send('<h1>Bot 24H ON!</h1>'));
app.listen(process.env.PORT || 2000, () => console.log('Server is running'));

const { token, channel: CHANNEL_ID, guild: GUILD_ID } = process.env;
if (!token || !CHANNEL_ID || !GUILD_ID) {
  console.error('ناقص متغير من: token / channel / guild');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

let joining = false;

async function joinVoice() {
  if (joining || !client.isReady()) return;

  const current = getVoiceConnection(GUILD_ID);
  if (current && current.state.status === VoiceConnectionStatus.Ready) return;

  joining = true;
  let connection;
  try {
    const channel = await client.channels.fetch(CHANNEL_ID);
    if (!channel?.isVoiceBased() || channel.guildId !== GUILD_ID) {
      throw new Error('آيدي الروم غلط أو الروم ليس في هذا السيرفر');
    }

    current?.destroy();
    connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guildId,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true,
    });
    connection.on('error', (e) => console.log('[Voice Error]', e.message));

    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    console.log('[Voice] دخل الروم بنجاح');
  } catch (e) {
    console.log('[Voice] فشل الدخول:', e.message);
    if (connection && connection.state.status !== VoiceConnectionStatus.Destroyed) {
      connection.destroy();
    }
  } finally {
    joining = false;
  }
}

client.once(Events.ClientReady, () => {
  console.log(`Logged in as ${client.user.tag}`);
  joinVoice();
  setInterval(joinVoice, 15_000); // يعيد الدخول إذا انقطع
});

client.on(Events.Error, (e) => console.log('[Client Error]', e.message));

console.log('Logging in...');
client.login(token).catch((e) => {
  console.error('فشل تسجيل الدخول:', e.message);
  process.exit(1);
});
