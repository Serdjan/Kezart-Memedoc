import { describe, expect, it } from "vitest";
import { objectifParDefaut, objectifsArriere } from "./objectifs";

const cam = (deviceId: string, label: string) => ({ deviceId, label, kind: "videoinput" as MediaDeviceKind });

describe("objectifs du téléphone", () => {
  it("iPhone : la caméra virtuelle qui passe seule en macro, jamais l'ultra grand-angle", () => {
    const liste = objectifsArriere([
      cam("a", "Caméra avant"),
      cam("u", "Caméra ultra grand-angle arrière"),
      cam("t", "Caméra téléobjectif arrière"),
      cam("b", "Caméra arrière"),
      cam("d", "Caméra triple arrière"),
    ]);
    expect(liste.map((o) => o.id)).toEqual(["u", "t", "b", "d"]);
    expect(objectifParDefaut(liste, null)?.id).toBe("d");
  });
  it("iPhone en anglais sans caméra virtuelle : le grand-angle", () => {
    const liste = objectifsArriere([cam("u", "Back Ultra Wide Camera"), cam("b", "Back Camera"), cam("f", "Front Camera")]);
    expect(objectifParDefaut(liste, null)?.id).toBe("b");
  });
  it("Android : le premier objectif arrière, l'objectif principal", () => {
    const liste = objectifsArriere([cam("0", "camera2 0, facing back"), cam("1", "camera2 1, facing front"), cam("2", "camera2 2, facing back")]);
    expect(liste.map((o) => o.id)).toEqual(["0", "2"]);
    expect(objectifParDefaut(liste, null)?.id).toBe("0");
  });
  it("le choix de la personne l'emporte, tant que l'objectif existe", () => {
    const liste = objectifsArriere([cam("0", "camera2 0, facing back"), cam("2", "camera2 2, facing back")]);
    expect(objectifParDefaut(liste, "2")?.id).toBe("2");
    expect(objectifParDefaut(liste, "disparu")?.id).toBe("0");
  });
  it("sans libellé lisible, toutes les caméras sauf l'avant", () => {
    expect(objectifsArriere([cam("x", ""), cam("y", "")]).length).toBe(2);
  });
});
