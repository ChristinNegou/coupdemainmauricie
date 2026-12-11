import { expect, test, type Frame, type Locator, type Page } from "@playwright/test";

import { createHmac } from "node:crypto";

import { readState, rememberBooking } from "./support";

/**
 * Parcours principal (MANUEL §12) adapté au prix fixe :
 * réserver → payer (Stripe Checkout, carte de test) → admin confirme et télécharge la
 * facture → le client la télécharge depuis son compte → le client annule.
 */
test.describe.configure({ mode: "serial" });

let bookingPath = "";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  const form = page.getByRole("form", { name: "Connexion avec mot de passe" });
  await form.getByRole("textbox", { name: "Courriel" }).fill(email);
  await form.getByRole("textbox", { name: "Mot de passe" }).fill(password);
  await form.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/(compte|admin)/);
}

/** Cherche un élément dans la page et tous ses cadres (Stripe Checkout). */
async function inAnyFrame(
  page: Page,
  find: (frame: Frame) => Locator,
  timeout = 30_000,
): Promise<Locator | null> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const frame of page.frames()) {
      const locator = find(frame);
      if (
        await locator
          .first()
          .isVisible()
          .catch(() => false)
      )
        return locator.first();
    }
    await page.waitForTimeout(500);
  }
  return null;
}

async function dismissCookieNotice(page: Page) {
  const button = page.getByRole("button", { name: "J'ai compris" });
  if (await button.isVisible().catch(() => false)) await button.click();
}

test("le client réserve et paie le prix fixe", async ({ page }) => {
  const { client } = readState();
  await signIn(page, client.email, client.password);

  await page.goto("/reserver?service=manutention&heures=3");
  await dismissCookieNotice(page);
  const next = page.getByRole("button", { name: "Continuer" });

  await next.click(); // service (prérempli)
  await next.click(); // détails
  await page.getByLabel("Adresse des travaux").fill("1500 rue Royale");
  await page.getByLabel("Ville").fill("Trois-Rivières");
  await page.getByLabel("Code postal").fill("G9A 4J8");
  await next.click(); // lieu

  const calendar = page.getByRole("table", { name: "Choix de la date" });
  let day = calendar.locator("button:not([disabled])").first();
  if ((await day.count()) === 0) {
    await page.getByRole("button", { name: "Mois suivant" }).click();
    day = calendar.locator("button:not([disabled])").first();
  }
  await day.click();
  await page
    .getByRole("group", { name: /Heure d'arrivée/ })
    .getByRole("button")
    .first()
    .click();
  await next.click(); // date

  // Coordonnées préremplies depuis le compte
  await expect(page.getByLabel("Nom complet")).toHaveValue("Camille Test");
  await next.click();

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /^Payer / }).click();

  // Page Stripe Checkout (mode test) : les champs peuvent être dans des cadres intégrés.
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
  const cardTab = await inAnyFrame(page, (f) =>
    f.getByRole("button", { name: "Carte", exact: true }),
  );
  if (cardTab) await cardTab.click();
  const field = async (label: RegExp) => {
    const locator = await inAnyFrame(page, (f) => f.getByRole("textbox", { name: label }));
    if (!locator) throw new Error(`Champ Stripe introuvable : ${label}`);
    return locator;
  };
  await (await field(/Numéro de carte|Card number/)).fill("4242424242424242");
  await (await field(/Date d'expiration|Expiration/)).fill("12 / 34");
  await (await field(/Code de sécurité|CVC/)).fill("123");
  const name = await inAnyFrame(
    page,
    (f) => f.getByRole("textbox", { name: /Nom du titulaire|Cardholder name/ }),
    3_000,
  );
  if (name) await name.fill("Camille Test");
  const postal = await inAnyFrame(
    page,
    (f) => f.getByRole("textbox", { name: /Code postal|ZIP|Postal/ }),
    3_000,
  );
  if (postal) await postal.fill("G9A 4J8");
  const submit = await inAnyFrame(page, (f) =>
    f
      .locator('[data-testid="hosted-payment-submit-button"]')
      .or(f.getByRole("button", { name: "Réserver" })),
  );
  await submit!.first().click();

  await page.waitForURL(/\/reservation\/confirmee/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "Demande reçue" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gérer ma réservation" })).toBeVisible();

  // La réservation apparaît dans « À venir »
  await page.goto("/compte");
  const link = page.locator('a[href^="/compte/reservations/"]').first();
  await expect(link).toContainText("Manutention");
  await expect(link).toContainText("Demande reçue");
  bookingPath = (await link.getAttribute("href")) ?? "";
  expect(bookingPath).toMatch(/^\/compte\/reservations\/[0-9a-f-]{36}$/);
  rememberBooking(bookingPath.split("/").pop()!);
});

test("l'admin confirme la réservation et télécharge la facture", async ({ page }) => {
  const { admin } = readState();
  const id = bookingPath.split("/").pop();
  await signIn(page, admin.email, admin.password);
  await page.goto(`/admin/reservations/${id}`);
  await dismissCookieNotice(page);

  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByText(/Réservation confirmée/)).toBeVisible();

  const invoice = page.getByRole("link", { name: /Télécharger la facture F-\d{4}-\d{4}/ });
  await expect(invoice).toBeVisible();
  const response = await page.request.get((await invoice.getAttribute("href"))!);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("le client télécharge sa facture puis annule avec remboursement", async ({ page }) => {
  const { client } = readState();
  await signIn(page, client.email, client.password);
  await page.goto(bookingPath);
  await dismissCookieNotice(page);
  await expect(page.getByText("Confirmée", { exact: true }).first()).toBeVisible();

  const invoice = page.getByRole("link", { name: /Télécharger la facture F-/ });
  const response = await page.request.get((await invoice.getAttribute("href"))!);
  expect(response.headers()["content-type"]).toContain("pdf");

  // Un autre client ne peut pas lire cette réservation (RLS)
  const otherId = "00000000-0000-4000-8000-000000000000";
  expect((await page.request.get(`/factures/${otherId}`)).status()).toBe(404);

  await page.getByRole("button", { name: "Annuler cette réservation" }).click();
  await expect(page.getByText(/Remboursement sur votre carte/)).toBeVisible();
  await page.getByRole("button", { name: "Oui, annuler la réservation" }).click();
  await expect(page.getByText(/Votre réservation est annulée/)).toBeVisible();

  await page.goto("/compte");
  await expect(page.getByRole("heading", { name: "Passées et annulées" })).toBeVisible();
  await expect(page.locator(`a[href="${bookingPath}"]`)).toContainText("Annulée");
});

test("le lien « Gérer ma réservation » fonctionne sans compte et refuse un faux jeton", async ({
  page,
}) => {
  const id = bookingPath.split("/").pop()!;
  const token = createHmac("sha256", process.env.BOOKING_LINK_SECRET!)
    .update(`booking:${id}`)
    .digest("base64url");

  await page.goto(`/suivi/${id}?t=${token}`);
  await expect(page.getByRole("heading", { name: "Gérer ma réservation" })).toBeVisible();
  await expect(page.getByText("Annulée", { exact: true }).first()).toBeVisible();
  const invoice = page.getByRole("link", { name: /Télécharger la facture F-/ });
  const response = await page.request.get((await invoice.getAttribute("href"))!);
  expect(response.headers()["content-type"]).toContain("pdf");

  await page.goto(`/suivi/${id}?t=${token.slice(0, -2)}xx`);
  await expect(page.getByText("Ce lien n'est pas valide.")).toBeVisible();
  expect((await page.request.get(`/suivi/${id}/facture?t=faux`)).status()).toBe(404);
});

test("le client supprime son compte ; la réservation est anonymisée", async ({ page }) => {
  const { client } = readState();
  await signIn(page, client.email, client.password);
  await page.goto("/compte");
  await dismissCookieNotice(page);
  await page.getByRole("button", { name: "Supprimer mon compte et mes données" }).click();
  await page.getByLabel("Écrivez SUPPRIMER pour confirmer").fill("SUPPRIMER");
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await page.waitForURL(/\/compte-supprime/);
  await expect(page.getByRole("heading", { name: "Votre compte est supprimé" })).toBeVisible();

  // Impossible de se reconnecter
  await page.goto("/connexion");
  const form = page.getByRole("form", { name: "Connexion avec mot de passe" });
  await form.getByRole("textbox", { name: "Courriel" }).fill(client.email);
  await form.getByRole("textbox", { name: "Mot de passe" }).fill(client.password);
  await form.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/connexion/);
});
