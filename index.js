require("dotenv").config();
const { Client } = require("discord.js-selfbot-v13");

const tokens = process.env.TOKENS.split(",").map(x => x.trim());
const CHANNEL_ID = process.env.CHANNEL_ID;
const INTERVAL = Number(process.env.INTERVAL_MS);

// Split messages: Group by token
const messageGroups = process.env.MESSAGES.split(";").map(group => {
    return group.split("|").map(m => m.trim());
});

async function startClient(token, tokenIndex) {
    const MESSAGES_BEFORE_RELOGIN = 5;
    let messageCount = 10;
    let client = new Client();
    let messageInterval;

    const connect = async () => {
        try {
            await client.login(token);
            console.log(`✅ Logged in as ${client.user.tag}`);
            
            const channel = await client.channels.fetch(CHANNEL_ID).catch(() => null);
            if (!channel) {
                console.log(`❌ Channel not found for ${client.user.tag}`);
                return false;
            }

            const msgs = messageGroups[tokenIndex];
            if (!msgs || msgs.length === 0) {
                console.log(`⚠️ No messages found for token index ${tokenIndex}`);
                return false;
            }

            console.log(`💬 ${client.user.tag} messages:`, msgs);

            let i = 0;
            messageInterval = setInterval(async () => {
                if (messageCount >= MESSAGES_BEFORE_RELOGIN) {
                    console.log(`🔄 Re-logging in ${client.user.tag} after ${messageCount} messages`);
                    clearInterval(messageInterval);
                    client.destroy();
                    client = new Client();
                    messageCount = 0;
                    await new Promise(resolve => setTimeout(resolve, 1000)); // Small delay before reconnecting
                    await connect();
                    return;
                }

                const msg = msgs[i % msgs.length];
                i++;
                messageCount++;

                try {
                    await channel.send(msg);
                    console.log(`📨 [${client.user.tag}] Sent: ${msg} (${messageCount}/${MESSAGES_BEFORE_RELOGIN})`);
                } catch (err) {
                    console.log(`⚠️ Send error for ${client.user ? client.user.tag : 'unknown user'}:`, err.message);
                }
            }, 0); // No delay between messages

            return true;
        } catch (err) {
            console.log(`❌ Error in ${token.substring(0, 10)}...:`, err.message);
            return false;
        }
    };

    // Initial connection
    await connect();
}

// Start clients sequentially with a small delay between each
(async () => {
    for (let i = 0; i < tokens.length; i++) {
        await startClient(tokens[i], i);
        await new Promise(resolve => setTimeout(resolve, 1000)); // Small delay between starting clients
    }
})();