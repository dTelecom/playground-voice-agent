# dTelecom voice agent

A voice agent you run on your own computer for the **Voice agent** tab of the [dTelecom Cloud](https://cloud.dtelecom.org) dashboard Playground.

How a conversation works:

1. The dashboard shows a room name and joins that room with your microphone.
2. This worker joins the same room as the agent:
   - it hears you through dTelecom speech-to-text;
   - it answers with a language model on [OpenRouter](https://openrouter.ai);
   - it speaks the answer through dTelecom text-to-speech.

dTelecom does not host the agent. Your keys stay on your machine.

It is built on [`@dtelecom/agents-js`](https://github.com/dTelecom/agents-js) in cloud mode, so the code is also a small, complete example of a dTelecom voice agent.

## What you need

- **Node.js 22 or newer.** It runs on macOS, Linux and Windows, with nothing native to build.
- **A dTelecom Cloud project with credits, and an API key and its secret** from that project's API keys page. It must be the project selected in the dashboard. The secret is shown only once, when you create the key; if you no longer have it, create a new key.
- **An [OpenRouter API key](https://openrouter.ai/keys).** The language model is billed by OpenRouter.

## Quick start

```sh
git clone https://github.com/dTelecom/playground-voice-agent.git
cd playground-voice-agent
npm install
```

Open **Playground → Voice agent** in the dashboard and copy the commands. They include the room name. Start the worker with them:

```sh
npm run agent -- --room ROOM_NAME
```

The first run creates `.env` from `.env.example`, names the missing keys and where to get each, and stops:

```text
Created /path/to/playground-voice-agent/.env with blank keys. Fill them in, then run the command again:
  DTELECOM_API_KEY     API keys page of your project in the dTelecom Cloud dashboard
  DTELECOM_API_SECRET  shown once, when the API key is created
  OPENROUTER_API_KEY   https://openrouter.ai/keys
```

Put the keys in `.env`:

```sh
DTELECOM_API_KEY=dtk_live_...
DTELECOM_API_SECRET=dts_...
OPENROUTER_API_KEY=sk-or-v1-...
```

Then run the same command again.

Press **Join** in the dashboard and talk. You can start the worker before or after you join.

Keep the terminal open while you talk.

The worker stops when:

- everyone leaves the room;
- nobody joins within 5 minutes;
- you press Ctrl+C.

For the next conversation, run the same command again.

## Configuration

Settings come from `.env` in this folder or from the environment. Command-line options override them.

The worker never asks for anything. When a key or the room is missing, it names it and exits.

| Variable              | Option        | Default                      |                                                               |
| --------------------- | ------------- | ---------------------------- | ------------------------------------------------------------- |
| `DTELECOM_API_KEY`    |               | required                     | API key of the dashboard's project                            |
| `DTELECOM_API_SECRET` |               | required                     | Its secret                                                    |
| `OPENROUTER_API_KEY`  |               | required                     | OpenRouter key for the language model                         |
| `OPENROUTER_MODEL`    | `--model`     | `openai/gpt-6-luna`          | Any [OpenRouter model](https://openrouter.ai/models)          |
| `AGENT_LANGUAGE`      | `--language`  | `en`                         | The language the agent hears and speaks                       |
| `AGENT_VOICE`         | `--voice`     | depends on the language      | Text-to-speech voice                                          |
| `ROOM_NAME`           | `--room`      | required                     | Room name from the dashboard                                  |
| `DTELECOM_CLOUD_URL`  | `--cloud-url` | `https://cloud.dtelecom.org` | The dTelecom Cloud address. A path such as `/api` is ignored. |

`npm run agent -- --help` lists the options.

**Languages:** `ar` `bg` `cs` `da` `de` `el` `en` `es` `et` `fi` `fr` `hi` `hr` `hu` `id` `it` `ja` `ko` `lt` `lv` `nl` `pl` `pt` `ro` `ru` `sk` `sl` `sv` `tr` `uk` `vi` `zh`.

**Voices.** `F1`–`F5` and `M1`–`M5` speak every language except Chinese. Some languages also have their own voices:

| Language | Voices                                                                                                                                                                                                                                                                                                             | Default      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `en`     | `af_alloy` `af_aoede` `af_bella` `af_heart` `af_jessica` `af_kore` `af_nicole` `af_nova` `af_river` `af_sarah` `af_sky` `am_adam` `am_echo` `am_eric` `am_fenrir` `am_liam` `am_michael` `am_onyx` `am_puck` `am_santa` `bf_alice` `bf_emma` `bf_isabella` `bf_lily` `bm_daniel` `bm_fable` `bm_george` `bm_lewis` | `af_heart`   |
| `es`     | `ef_dora` `em_alex` `em_santa`                                                                                                                                                                                                                                                                                     | `ef_dora`    |
| `fr`     | `ff_siwis`                                                                                                                                                                                                                                                                                                         | `ff_siwis`   |
| `hi`     | `hf_alpha` `hf_beta` `hm_omega` `hm_psi`                                                                                                                                                                                                                                                                           | `hf_alpha`   |
| `it`     | `if_sara` `im_nicola`                                                                                                                                                                                                                                                                                              | `if_sara`    |
| `ja`     | `jf_alpha` `jf_gongitsune` `jf_nezumi` `jf_tebukuro` `jm_kumo`                                                                                                                                                                                                                                                     | `jf_alpha`   |
| `pt`     | `pf_dora` `pm_alex` `pm_santa`                                                                                                                                                                                                                                                                                     | `pf_dora`    |
| `zh`     | `zf_xiaobei` `zf_xiaoni` `zf_xiaoxiao` `zf_xiaoyi` `zm_yunjian` `zm_yunxi` `zm_yunxia` `zm_yunyang`                                                                                                                                                                                                                | `zf_xiaobei` |

Every other language defaults to `F1`.

## How it works

- **Joining.** The worker uses your API key and secret to get a room token from dTelecom Cloud and joins as participant `agent`. It extends the token itself while you talk.
- **Speech.** Speech-to-text and text-to-speech sessions are opened with the same key and linked to the agent's room session, so the dashboard shows them on the room in Sessions.
- **Greeting.** The agent greets you once, when you are in the room. After that it answers every turn and stops speaking when you interrupt it.
- **Dashboard updates.** The worker sends what it hears and says, while you talk and once final, and its state, to the dashboard as room data messages (below). The dashboard never connects to your computer.
- **Code:** `src/agent.ts` sets up the providers and the model options. The instructions and greetings are in `src/speech.ts`, the voices in `src/voices.ts`.

## Costs

The agent uses your project's credits at the normal rates:

- its own room time;
- speech-to-text minutes;
- text-to-speech characters.

Your browser's room time is billed separately, to the same project. OpenRouter bills the language model to your OpenRouter account. A worker that nobody joins leaves after 5 minutes, so an empty room costs little.

## Messages to the dashboard

These are data packets on the room:

- **Topic:** `playground-agent`.
- **Delivery:** reliable.
- **Format:** UTF-8 JSON, one message per packet.
- **Fields:** every message has `"v": 1` and a `type`. Receivers ignore types and versions they do not know.

| From      | `type`    | Fields                                                 | When                                                           |
| --------- | --------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| dashboard | `hello`   |                                                        | After joining. The worker answers with `ready`.                |
| worker    | `ready`   | `model`, `language`, `voice`                           | When someone joins, and in answer to `hello`                   |
| worker    | `state`   | `state`: `idle`, `listening`, `thinking` or `speaking` | When the agent's state changes                                 |
| worker    | `hearing` | `text`                                                 | What you are saying so far, before it is final; empty to clear |
| worker    | `heard`   | `text`                                                 | What the agent heard you say; replaces `hearing`               |
| worker    | `saying`  | `text`, `playing`                                      | When a sentence of the reply starts playing (below)            |
| worker    | `said`    | `text`; `interrupted: true` if you cut it short        | What the agent said, including the greeting; replaces `saying` |
| worker    | `error`   | `message`                                              | A speech, language model or connection error (secrets removed) |
| worker    | `ending`  | `reason`: `stopped`                                    | Before the worker leaves on Ctrl+C                             |

`hearing` and `saying` replace the previous one of their type:

- `hearing` carries everything you have said so far in the utterance.
- `saying` carries the reply so far: `text` is the sentences that have finished playing (empty for the first one), `playing` is the sentence playing now.

Texts longer than 4,000 characters are cut.

## Troubleshooting

**The agent never shows up in the dashboard**

- Check that the room name matches.
- Check that the API key belongs to the project selected in the dashboard. Rooms belong to a project, so a key from another project joins a different room.

**`did not accept the API key or secret`**

- Check the key and secret in `.env`.
- The key must belong to the dTelecom Cloud the worker connects to (the startup summary shows it).

**`no credits left`**

- Add credits in the dashboard's Billing page.

**The agent hears you but never answers**

- The terminal shows an `error` line from OpenRouter.
- Check `OPENROUTER_API_KEY`, your OpenRouter credits and the model name.

**Joining hangs or the audio drops**

- The agent needs outbound UDP to the media servers, with TCP as a fallback.
- Try another network, or allow the traffic in your firewall.

## License

[Apache-2.0](LICENSE)
