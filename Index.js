require('dotenv').config();
const fs = require('fs');
const {
  Client, GatewayIntentBits, SlashCommandBuilder,
  PermissionFlagsBits, MessageFlags,
} = require('discord.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// Quotes are stored per server
let data = fs.existsSync('quotes.json') ? JSON.parse(fs.readFileSync('quotes.json')) : {};
if (Array.isArray(data)) data = { [process.env.GUILD_ID]: data };
const save = () => fs.writeFile('quotes.json', JSON.stringify(data, null, 2), () => {});
const getQuotes = (guildId) => (data[guildId] ||= []);

// Defined the commands
const commands = [
  new SlashCommandBuilder()
    .setName('addquote')
    .setDescription('Save a quote')
    .addStringOption(o => o.setName('text').setDescription('The quote').setRequired(true))
    .addUserOption(o => o.setName('author').setDescription('Who said it').setRequired(true)),
  new SlashCommandBuilder()
    .setName('quote')
    .setDescription('Post a random quote')
    .addUserOption(o => o.setName('author').setDescription('Only quotes from this person')),
  new SlashCommandBuilder()
    .setName('listquotes')
    .setDescription('Show saved quotes with their numbers')
    .addUserOption(o => o.setName('author').setDescription('Only quotes from this person')),
  new SlashCommandBuilder()
    .setName('deletequote')
    .setDescription('Delete a quote by its number from /listquotes')
    .addIntegerOption(o => o.setName('number').setDescription('Quote number').setRequired(true).setMinValue(1))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
];

// Register commands in every server the bot is in
client.once('clientReady', async () => {
  for (const guild of client.guilds.cache.values()) {
    await guild.commands.set(commands);
  }
  console.log(`Logged in as ${client.user.tag} in ${client.guilds.cache.size} server(s)`);
});

// Register commands when the bot joins a new server
client.on('guildCreate', (guild) => guild.commands.set(commands));

// Handles commands
client.on('interactionCreate', async (i) => {
  if (!i.isChatInputCommand() || !i.guildId) return;
  console.log(`/${i.commandName} received, delay ${Date.now() - i.createdTimestamp}ms`);
  const quotes = getQuotes(i.guildId);

  if (i.commandName === 'addquote') {
    const text = i.options.getString('text');
    const author = i.options.getUser('author');
    quotes.push({ text, author: author.username });
    await i.reply(`Saved: "${text}" - ${author}`);
    save();
  }

  if (i.commandName === 'quote') {
    const author = i.options.getUser('author');
    const pool = author ? quotes.filter(q => q.author === author.username) : quotes;
    if (pool.length === 0) {
      return i.reply(author ? `No quotes saved from ${author.username} yet!` : 'No quotes saved yet!');
    }
    const q = pool[Math.floor(Math.random() * pool.length)];
    await i.reply(`"${q.text}" - ${q.author}`);
  }

  if (i.commandName === 'listquotes') {
    const author = i.options.getUser('author');
    const numbered = quotes.map((q, n) => ({ ...q, number: n + 1 }));
    const pool = author ? numbered.filter(q => q.author === author.username) : numbered;
    if (pool.length === 0) {
      return i.reply(author ? `No quotes saved from ${author.username} yet!` : 'No quotes saved yet!');
    }
    let list = pool.map(q => `${q.number}. "${q.text}" - ${q.author}`).join('\n');
    if (list.length > 1900) list = list.slice(0, 1900) + '\n...(list cut off)';
    await i.reply(list);
  }

  if (i.commandName === 'deletequote') {
    const number = i.options.getInteger('number');
    if (number > quotes.length) {
      return i.reply({ content: 'No quote with that number.', flags: MessageFlags.Ephemeral });
    }
    const [removed] = quotes.splice(number - 1, 1);
    await i.reply({ content: `Deleted: "${removed.text}" - ${removed.author}`, flags: MessageFlags.Ephemeral });
    save();
  }
});

client.login(process.env.DISCORD_TOKEN);