import { page } from "./page.js";
export { Standard } from "./standard.js";

export default {
  async fetch(requete, env) {
    const { pathname } = new URL(requete.url);
    if (pathname === "/" && requete.method === "GET") return page();
    if (/^\/(api|relais|twilio|essai)(\/|$)/.test(pathname)) {
      return env.STANDARD.get(env.STANDARD.idFromName("principal")).fetch(requete);
    }
    return new Response("Introuvable", { status: 404 });
  },
};
