import { request, discover, enabled } from "../src/runtime";
import { uid } from "../src/db";
const mode = process.argv[2];
if (
  process.argv[3] !== "--approved" ||
  process.env.PRODUCK_LIVE_MODE !== "true"
) {
  console.info(
    "Offline preview only. Discovery GET /services or reviewed POST /search, GET /routes/:routeId and POST /call.",
  );
} else {
  const log = async (title: string) => console.info(title);
  let calls = 0;
  const tick = () => {
    if (++calls > (mode === "discover" ? 1 : 3)) throw Error("Limit");
  };
  if (mode === "discover") await request(uid(), "services", {}, tick, log);
  else if (mode === "execute" && enabled()) {
    const links = await discover(
      uid(),
      "GEM/2024/B/4951284 official MEA corrigendum PDF",
      "",
      tick,
      log,
    );
    if (!links.length) throw Error("No official result");
  } else throw Error("Missing mode or reviewed route configuration");
}
