# GlobalGoal

A savings goal planner that runs in the browser and installs on a phone like an app (PWA). No server, no build step, no account. All data stays on the device.

## Features

- Goals with a name, icon, colour, currency, target amount, monthly contribution and target date
- Add savings with a dated history, undo, and delete individual entries
- Edit or delete goals; sort by progress, target, date or newest; filter active or done
- Smart tips based on your own goals (behind schedule, missing emergency fund, idle goals) plus 10 general savings tips and a tip of the day
- Charts: overall progress, progress by goal, savings over the last 6 months
- 8 languages: English, Sinhala, Tamil, Hindi, Chinese, Japanese, Spanish, French
- 12 currencies with conversion. Rates are approximate defaults; edit them or update online
- Light, dark or automatic theme
- Monthly reminder (banner, plus a notification when the app is opened if the browser allows it)
- Backup and restore as a JSON file
- Works offline after the first visit

## Run it locally

Service workers need `http://` or `https://`, so serve the folder instead of opening the file directly:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Publish on GitHub Pages

1. Create a new repository on GitHub and upload everything in this folder (keep the folder structure).
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/pages.yml` publishes the site.
4. Open the URL shown in the workflow run. On a phone, use **Add to Home Screen** to install it.

Command line version:

```bash
git init
git add .
git commit -m "GlobalGoal"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/globalgoal.git
git push -u origin main
```

## Updating the app

Browsers keep a cached copy. After you change files, edit `CACHE` in `sw.js` (for example `globalgoal-v4`) so every device drops its old copy.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, bottom tab bar |
| `css/style.css` | Layout and light/dark themes |
| `js/i18n.js` | All translations and savings tips |
| `js/app.js` | App logic, charts, backup, reminders |
| `manifest.json`, `sw.js`, `icons/` | Install and offline support |
| `.github/workflows/pages.yml` | GitHub Pages deployment |

## Notes

GlobalGoal is a planning tool, not financial advice. Ask a qualified advisor before major decisions.

## සිංහලෙන්

1. GitHub හි අලුත් repository එකක් සාදා, මෙම folder එකේ සියලු ගොනු (folder ව්‍යුහය සමඟම) upload කරන්න.
2. **Settings > Pages** තුළ **Source** එක **GitHub Actions** ලෙස තෝරන්න.
3. `main` branch එකට push කරන්න. ටික වේලාවකින් වෙබ් අඩවිය සජීවී වේ.
4. ෆෝන් එකේ browser menu එකෙන් **Add to Home Screen** තෝරා app එකක් ලෙස install කරන්න.
