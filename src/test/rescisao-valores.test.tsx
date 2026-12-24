import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RescisaoCalculator from "@/components/tools/RescisaoCalculator";

/** O que a tela mostra quando o salário é digitado deste jeito. */
function telaCom(salario: string): string {
  const { container, unmount } = render(<RescisaoCalculator />);
  fireEvent.change(document.getElementById("admissao")!, { target: { value: "2020-03-10" } });
  fireEvent.change(document.getElementById("demissao")!, { target: { value: "2025-06-20" } });
  fireEvent.change(document.getElementById("salario")!, { target: { value: salario } });
  const texto = container.textContent ?? "";
  unmount();
  return texto;
}

describe("valores digitados na rescisão", () => {
  it("mostra a tela", () => {
    render(<RescisaoCalculator />);
    expect(screen.getAllByText(/FGTS/).length).toBeGreaterThan(0);
  });

  it.each(["3000.50", "3000,50", "3.000,50", "3,000.50"])("lê %s como três mil reais e cinquenta centavos", (valor) => {
    expect(telaCom(valor)).toBe(telaCom("3000,50"));
    expect(telaCom(valor)).not.toBe(telaCom("300050"));
  });

  it.each([["3.000", "3000"], ["1.234.567", "1234567"], ["3000.5", "3000,5"]])("lê %s como %s", (valor, igual) => {
    expect(telaCom(valor)).toBe(telaCom(igual));
  });
});
