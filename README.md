# Flowers for Avantika

Interactive 3D ASCII/code-art blooming lily & rose bouquet with a blue morpho butterfly, built as a static webpage for GitHub Pages (adapted from `lily_bouquet.py`).

## Preview Locally

You can double-click `index.html` to open it directly in any browser, or serve the folder locally:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Controls

- **Drag** (mouse or touch): Rotate & tilt the bouquet
- **Scroll wheel**: Zoom in or out
- **Space** / `pause`: Pause or resume the animation
- **R** / `replay`: Replay the butterfly dust-trail intro
- **F** / `focus`: Toggle close-up focus on the hero lily

## Customize

Edit the `CONFIG` object at the top of `bouquet.js`:
- `hudLines`: Bottom-left message lines (`for Avantika` / `from me, Babygirl`)
- `tokens`: Code strings used to render petals, roses, leaves, wrap, ribbon, butterfly, and dewdrops
- `palette`: RGB colors for lilies, roses, wrap, ribbon, and butterfly

## Deploy to GitHub Pages

1. Create a new public repository on GitHub (for example, `flowers-for-avantika`).
2. Push this folder to the `main` branch:

   ```sh
   git init
   git add index.html styles.css bouquet.js .nojekyll README.md
   git commit -m "Add interactive bouquet for Avantika"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```

   *(Or include `lily_bouquet.py` too if you want the original Python script in the repo: `git add .`)*

3. On GitHub, open your repository and go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick **`main`** and **`/ (root)`**, and click **Save**.
5. After ~1 minute, your site will be live at:
   `https://<your-username>.github.io/<repo-name>/`
