export const HORAIRES = [
  { debut: '08:30', fin: '10:30' },
  { debut: '10:30', fin: '12:30' },
  { debut: '14:00', fin: '15:55' },
  { debut: '16:05', fin: '18:00' },
].map((h) => ({ ...h, cle: `${h.debut}-${h.fin}` }))