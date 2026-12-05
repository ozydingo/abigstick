---
title: "Your Public Key Is Public"
description: "Did AI just break encryption? Let's sift through the hype and act on the substance."
date: 2026-12-04 09:00:00 -0500
tags: [security, git, github, cryptography, ai]
---

A coworker dropped a link to a tweet from Cloudflare's CEO in Slack. Someone else mentioned OpenAI's math results. Wait, there were government statements about it? So where are we now on the scale of "crypto Twitter engagement farm" to "the internet is over"? Should I actually do anything about the news? The answer may depend on your risk tolerance, but the current situation crosses mine, and the first thing on my list of actions was to retire all my GitHub SSH keys. Here's my runbook in case you want to do the same.

## Hype, then not hype

There's been a steady drip of AI-and-cryptography news this year, and most of it was real research wrapped in hype:

- In July, Anthropic [showed](https://www.anthropic.com/research/discovering-cryptographic-weaknesses) Claude finding a much faster attack on AES-128 *cut down to 7 of its 10 rounds*, plus a weakness in HAWK, a post-quantum signature candidate nobody deploys. Interesting; zero production impact, and Anthropic said so.
- OpenAI published big batches of AI-generated math through the fall. None of it attacked encryption directly, but it's what got the cryptocurrency world nervous about elliptic curves.
- On November 30, Anthropic released papers on a theoretical quantum attack against the lattice math behind the *new* post-quantum standards. An independent panel of cryptographers [called the cost "galactic"](https://cirg.org/statements/1/).

The news ran through my "AI Hype" filter (just an agent skill of the same name), landing on a verdict: real research, nothing to change. Then one more link to [Matthew Prince's replies](https://x.com/AndrewCurran_/status/2128343597850448185) led me to something I'd missed in the noise.

On December 2, the ONCD, NSA and CISA put out a [joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities) saying (once you've picked up your eyes from rolling across the floor after reading "the latest generation of SI models") that US AI companies had "disclosed discoveries that impact the security of some cryptography currently in use." The same day: an [NSA advisory](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) on immediate steps toward post-quantum crypto, and a [joint statement](https://www.anthropic.com/news/joint-statement-post-quantum-cryptography) from Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI and Oracle backing it. Official government statements and eight rivals co-signing a statement within hours are a strong signal.

But put down the tin foil hat for a second. The statement's direct words call it "not an immediate and widespread threat," names no specific algorithms, and sets no deadline. The most consistent reading is an attack that's a lot cheaper than anyone thought but still expensive. A shrinking safety margin, not an open lock, specific to public-key cryptography -- which is what led me to target my GitHub SSH keys for retirement as a precaution.

## One of these things is not like the others

Public-key cryptography is clearly called out in the news we're focusing on.  This is where you upload a public key to a server (e.g. GitHub) and use a private key to sign requests to prove it's coming from you. Every action in the NSA advisory is about key exchange, signatures and certificates, and the NSA's own required suite still keeps AES-256 and SHA-384. So, some of the top items on my checklist could be dismissed as unaffected:

- S3 and KMS encryption at rest: AES-256.
- Rails encrypted attributes, credentials and cookies: AES-GCM and HMAC.
- S3 presigned URLs: HMAC-SHA256.

Watch the naming trap: "signed" doesn't mean public-key. Rails signed cookies and JWT `HS256` are HMAC, which is symmetric. JWT `RS256`/`ES256`, SSH keys, TLS certificates and CloudFront signed URLs are public-key.

But next on the list are SSH keys. And these didn't pass the "safe" test.

SSH authentication uses public-key cryptography. Signing and verification rely on a public and private key pair, and security relies on the fact that it is computationally infeasible to derive your private key from the public key.

But that fact is now in question. Your public key is, well, public, and you should assume any public key you use is out in the wild. To make this point, visit `https://github.com/<your-username>.keys`. Go ahead, do it from a friend's phone using incognito mode. It's public.

Once someone can reverse your public key into its private key counterpart, they can authenticate as you.

## Why GitHub SSH keys first

For each thing in my stack that uses public-key crypto, I asked: can an attacker get the public key, what does the attack need, and what does it unlock?

Most answers involve "be on the network path," which is a high bar. GitHub SSH keys are the exception. Your public keys are published:

```bash
curl https://github.com/<username>.keys
```

That's a feature, not a bug, and it was totally fine as long as nobody could work backwards from a public key to its private key. If that becomes feasible, the attack needs no network access and nothing of yours. Just math, offline, on a key anyone can download. And what it unlocks is everything you can do on GitHub: private repos, pushes, and through Actions workflows, whatever deploy secrets and cloud credentials your CI holds.

Which key types are at risk? Nobody official has said. The NSA advisory's inventory step, [as reported](https://words.filippo.io/nsa-advisory/), flags elliptic curves other than P-384 and P-521, and EdDSA (the family Ed25519 belongs to), while keeping RSA-3072 and P-384 as the NSA's own fallbacks. Filippo Valsorda, who maintains Go's cryptography libraries, reads that as P-256 and Curve25519/Ed25519 likely weakened, with RSA and P-384 possibly fine as stopgaps. Prince's take was broader: assume anything that uses RSA or elliptic curves. So the 256-bit curves are the likely target, and RSA is unclear.

Ed25519 is the default key type for most of us, and it's squarely in the suspected set. (Mine were RSA-3072, the NSA's own fallback size and probably fine. I switched anyway: the point is removing a category of attack, not reacting to one algorithm.)

The fix is cheap: authenticate git over HTTPS with a token managed by the [`gh` CLI](https://cli.github.com/). A token is random. It isn't derived from anything public, so there's nothing to compute. The attack goes from "anyone, offline" to "someone on the network path between you and GitHub," which is the same exposure every HTTPS login on the internet already has.

### Can't I just wait for GitHub?

Partly. GitHub has dropped DSA keys and password auth before, and it'll deprecate a broken key type when the break is public. But whoever has the method privately gets to use it first, against keys that are already published. There's a window between "feasible for someone" and "GitHub's deadline," and the switch takes ten minutes.

## The switch

You need `gh` 2.103.0 or later for expiring tokens. Before you start: what grants access is the public key *registered on your account*, not whatever your laptop happens to use. Pointing git at HTTPS does nothing while the key is still registered.

### 1. Remove your SSH keys from GitHub

Delete your authentication keys at [github.com/settings/keys](https://github.com/settings/keys). This breaks SSH access to GitHub immediately on every machine, so do it when you're ready to finish the rest.

It's reversible: your private key is still on your laptop, so you can re-add the `.pub` file if you need to (and re-authorize it for any SSO org). Signing keys can stay; a forged commit signature doesn't grant access.

### 2. Clear old GitHub credentials

```bash
printf 'protocol=https\nhost=github.com\n\n' | git credential reject
```

Git doesn't store credentials itself; it asks credential helpers (the macOS keychain, Git Credential Manager, `~/.git-credentials`) and uses the first answer. This tells every helper to forget what it holds for github.com. Skip it, and an old token in your keychain can quietly keep working while you think git is using `gh`. Ask me how I know.

### 3. Log in with gh

```bash
gh auth login --hostname github.com --git-protocol https --web --expiring
```

`--expiring` makes the token last only hours; `gh` refreshes it in the background, so a leaked copy goes stale fast. It's opt-in and [fairly new](https://github.blog/changelog/2026-10-21-github-cli-opt-in-to-expiring-auto-refreshing-oauth-tokens).

An expiring token only works if `gh` hands git the current token every time it connects, so `gh` offers to become git's credential helper. Choose **Set up gh as your Git credential helper (recommended)**. It adds a block like this to `~/.gitconfig`:

```ini
[credential "https://github.com"]
	helper =
	helper = !/opt/homebrew/bin/gh auth git-credential
```

The empty `helper =` clears any helpers inherited from system config (Homebrew's git sets up the macOS keychain), for github.com only. Then git asks `gh` for the current token on every connection. Other hosts keep using whatever they used before. If you picked "Continue without it," `gh auth setup-git` writes the same block.

This prompt has a history. In my first pilot I logged in *without* `--expiring`, and that version asks a different question: "Authenticate Git with your GitHub credentials?" I said yes, and since the keychain was already a helper, `gh` saved a copy of its token *into the keychain* instead of serving it. Git kept working, through a stored copy that would never refresh. So the first version of our runbook said to answer No and run `gh auth setup-git` yourself. Then we switched the runbook to expiring tokens without re-testing that path, and the advice no longer matched the prompt people actually saw. A colleague caught it by running the runbook exactly as written. Lesson re-learned: the only real test of a runbook is someone else following it on a clean machine.

### 4. Route SSH remotes over HTTPS

Your existing clones still have `git@github.com:...` URLs. Rather than editing every one:

```bash
git config --global --add url."https://github.com/".insteadOf git@github.com:
git config --global --add url."https://github.com/".insteadOf ssh://git@github.com/
```

Git rewrites the prefix on every connection, which also covers submodules and git dependencies in your `Gemfile` or `package.json`. The stored URLs don't change. Which leads to a gotcha: `git remote -v` shows URLs *after* rewriting, so your SSH remotes will suddenly display as HTTPS. To see what's actually stored:

```bash
git config --get remote.origin.url
# => git@github.com:me/my-repo.git
```

## Did it work?

Run these from inside a **private** repo. My first test used a public one, and of course it worked: git never asks for credentials to read a public repo. Proved nothing.

GitHub should no longer accept your SSH key:

```bash
ssh -T git@github.com
# => git@github.com: Permission denied (publickey).
```

If it greets you by username, a key is still registered.

`gh` should be the only credential helper for GitHub:

```bash
git --no-pager config --show-origin --get-all credential.https://github.com.helper
# => file:/Users/me/.gitconfig
# => file:/Users/me/.gitconfig	!/opt/homebrew/bin/gh auth git-credential
```

The blank first entry matters; without it, the keychain still runs ahead of `gh`. If this doesn't match, run `gh auth setup-git`.

And git should actually *call* only `gh` when it connects:

```bash
GIT_TRACE=1 git ls-remote origin HEAD 2>&1 >/dev/null | grep -o "run_command: .*credential.*"
# => run_command: '/opt/homebrew/bin/gh auth git-credential get'
# => run_command: '/opt/homebrew/bin/gh auth git-credential store'
```

`get` is git asking for a token. `store` is git offering the working credential back to every helper after GitHub accepts it. If you see `credential-osxkeychain` here, that's how a token ends up copied into the keychain.

Then clean up: revoke apps and tokens you don't use at [github.com/settings/applications](https://github.com/settings/applications) and [github.com/settings/tokens](https://github.com/settings/tokens). Keep "GitHub CLI"; revoking it kills every `gh` login, including the one you just made. Repeat on your other machines.

## If your dotfiles own ~/.gitconfig

If your dotfiles install *copies* `~/.gitconfig` into place, the next install silently erases what steps 3 and 4 added, and you'll drift back to pasting a long-lived token into the keychain. Put this in the repo's copy instead:

```ini
[credential "https://github.com"]
	helper =
	helper = !gh auth git-credential
[credential "https://gist.github.com"]
	helper =
	helper = !gh auth git-credential
[url "https://github.com/"]
	insteadOf = git@github.com:
	insteadOf = ssh://git@github.com/
```

It calls `gh` by name, because `gh` itself writes an absolute path, and that path differs between Apple silicon and Intel Macs.

That's it. My [github.com/ozydingo.keys](https://github.com/ozydingo.keys) is now a blank page, which is the most secure thing I've published all year.
