// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
import { TestBed } from '@angular/core/testing';
import { Aviso } from './aviso';
import type { TipoAviso } from '../avisos.service';

async function crear(tipo: TipoAviso, cerrable = true) {
  await TestBed.configureTestingModule({ imports: [Aviso] }).compileComponents();
  const fixture = TestBed.createComponent(Aviso);
  fixture.componentRef.setInput('tipo', tipo);
  fixture.componentRef.setInput('mensaje', 'Mensaje de prueba');
  fixture.componentRef.setInput('cerrable', cerrable);
  fixture.detectChanges();
  return fixture;
}

describe('Aviso', () => {
  it.each([
    ['exito', 'status', 'Éxito'],
    ['info', 'status', 'Información'],
    ['aviso', 'alert', 'Aviso'],
    ['error', 'alert', 'Error'],
  ] as const)('%s se anuncia con role=%s y título %s', async (tipo, rol, titulo) => {
    const fixture = await crear(tipo);
    const tarjeta = fixture.nativeElement.querySelector('.aviso') as HTMLElement;
    expect(tarjeta.getAttribute('role')).toBe(rol);
    expect(tarjeta.classList.contains(`aviso-${tipo}`)).toBe(true);
    expect(tarjeta.textContent).toContain(`${titulo}:`);
    expect(tarjeta.textContent).toContain('Mensaje de prueba');
    expect(tarjeta.querySelector('svg path')?.getAttribute('d')).toContain('M13 16h-1v-4h1');
  });

  it('el botón de cerrar es accesible y emite el cierre', async () => {
    const fixture = await crear('error');
    const cierres: void[] = [];
    fixture.componentInstance.cerrar.subscribe(() => cierres.push(undefined));
    const boton = fixture.nativeElement.querySelector('.aviso-cerrar') as HTMLButtonElement;
    expect(boton.getAttribute('aria-label')).toContain('Cerrar el aviso');
    boton.click();
    expect(cierres).toHaveLength(1);
  });

  it('sin cerrable no hay botón (uso en línea dentro de una página)', async () => {
    const fixture = await crear('info', false);
    expect(fixture.nativeElement.querySelector('.aviso-cerrar')).toBeNull();
  });
});
