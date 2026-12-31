# Isula Poterie

Everything for the Isula Poterie website, logo and business card.
You don't need any technical skills: most tasks are a **double-click** on one of the files below.

## What do you want to do?

| I want to... | Double-click |
|---|---|
| Try new photos on this computer | **`update-photos`** |
| Look at the website on this computer | **`preview-website`** |
| Create the business card image | **`export-business-card`** |
| Recreate the logo images | **`export-logos`** |

Windows may show the names with `.bat` at the end: it is the same file.

**The first time**, Windows may say "Windows protected your PC". Click **More info**, then **Run anyway**.

## Add, replace or remove photos

**To put photos online**, use the `Photos Isula Poterie` folder on the Mac: double-click **`LISEZ-MOI`** (in French), then **`Publier`**.

The steps below only **try** photos on this computer.

1. Open the **`photo-sources`** folder, then the category: bowls (`01-bols-coupelles`), plates (`02-plats`), vases (`03-vases`) or other (`04-autres-divers`).
2. **To add a photo**, copy it there and name it with a number and the material, for example `09-gres.jpg` or `10-faience.jpg`. The number sets its position on the page. The material becomes the caption.
   **To remove a photo**, delete it from the folder. Keep a copy somewhere else if you may need it again.
3. Go back to the main folder and double-click **`update-photos`**. Wait for the summary, then press any key.
4. Double-click **`preview-website`** to check the result.

The brightness of the photos is evened out automatically, and your originals are never changed. To compare before and after, double-click `photo-comparison`.

More help (new category, order, captions): open `README` in the `photo-sources` folder.

## Put your changes online

Photos go online with **`Publier`**, on the Mac. It updates the test website first, then the real one (https://isulapoterie.com) once you approve.

For any other change, ask the person who manages the website. The test website is here:

https://tyaxxx.github.io/isulapoterie-QA/

## Use the logo

Open **`branding`**, then **`logo`**:

- **`png`** folder: for Word, email, Instagram and Facebook. If you are not sure, use this one.
- **`svg`** folder: for a printer or a designer.

| Logo | Use it on |
|---|---|
| `logo-full-navy` | a light background |
| `logo-full-white` | a dark background or a photo |
| `logo-symbol-...` | the symbol alone, without the name |
| `logo-app-icon` | a profile picture |

## Print or change the business card

**To get the image**, double-click `export-business-card`. The folder with the finished card (`card.png`) opens by itself.

**If the printer asks for a "bleed"** (extra margin around the card):

1. Open `branding`, then `business-card`, and double-click `card.html`.
2. Press **Ctrl + P** and choose **Save as PDF**.
3. Send that PDF to the printer.

**To change the name, email, website or Instagram:**

1. In the same folder, right-click `card.html`, then **Open with** and **Notepad**.
2. Near the end, change only the text on the lines marked `EDIT`. Save.
3. Double-click `export-business-card` again.

## What is in each folder?

| Folder | What it is | Can I change it? |
|---|---|---|
| `photo-sources` | Your original photos | **Yes**, this is where you work |
| `branding` | Logo, colours, business card | Yes, to use the logo or edit the card |
| `website` | The website itself | No, it is updated for you |
| `tools`, `tests` | What makes the double-click files work | No |
| `archives` | Backups | No, keep them |

## If something goes wrong

- **A photo does not appear:** check its name (`09-gres.jpg`: a number, a dash, no spaces or accents), then run `update-photos` again.
- **A photo looks worse after the update:** add `.no-correction` to its name, for example `07-gres.no-correction.jpg`, then run `update-photos` again.
- **The website looks unchanged:** press **Ctrl + F5** in the browser.
- **A window shows an error:** take a screenshot of it and send it to the person who manages the website.

*For developers: see [`tools/DEVELOPERS.md`](tools/DEVELOPERS.md).*
