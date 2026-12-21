// Musicalia su Windows: misura e posizione della finestra.
// Alla prima apertura quasi tutto lo schermo; alla chiusura si salvano nel registro
// (HKCU\Software\Musicalia) e alla riapertura si ritrovano uguali.
#pragma once
#include <windows.h>

namespace finestra {

inline const wchar_t* kChiave = L"Software\\Musicalia\\Finestra";

inline bool Leggi(const wchar_t* nome, DWORD* v) {
  DWORD dim = sizeof(DWORD);
  return ::RegGetValueW(HKEY_CURRENT_USER, kChiave, nome, RRF_RT_REG_DWORD, nullptr, v, &dim) == ERROR_SUCCESS;
}

// Misure logiche (a 96 dpi), come le vuole Win32Window::Create.
inline void Iniziale(LONG* x, LONG* y, LONG* w, LONG* h, bool* ingrandita) {
  const double scala = ::GetDpiForSystem() / 96.0;
  RECT area;
  ::SystemParametersInfoW(SPI_GETWORKAREA, 0, &area, 0);
  const LONG aw = area.right - area.left, ah = area.bottom - area.top;
  *w = static_cast<LONG>(aw * 0.94 / scala);
  *h = static_cast<LONG>(ah * 0.94 / scala);
  *x = static_cast<LONG>((area.left + aw * 0.03) / scala);
  *y = static_cast<LONG>((area.top + ah * 0.03) / scala);
  *ingrandita = false;
  DWORD sx, sy, sw, sh, sm = 0;
  if (Leggi(L"X", &sx) && Leggi(L"Y", &sy) && Leggi(L"W", &sw) && Leggi(L"H", &sh) && sw >= 400 && sh >= 300) {
    // la finestra salvata deve stare almeno in parte su uno schermo collegato
    RECT r = {static_cast<LONG>(static_cast<int>(sx)), static_cast<LONG>(static_cast<int>(sy)),
              static_cast<LONG>(static_cast<int>(sx) + static_cast<int>(sw)), static_cast<LONG>(static_cast<int>(sy) + static_cast<int>(sh))};
    if (::MonitorFromRect(&r, MONITOR_DEFAULTTONULL) != nullptr) {
      *x = r.left; *y = r.top; *w = r.right - r.left; *h = r.bottom - r.top;
    }
    if (Leggi(L"Ingrandita", &sm)) *ingrandita = sm != 0;
  }
}

inline void Salva(HWND hwnd) {
  WINDOWPLACEMENT wp = {sizeof(WINDOWPLACEMENT)};
  if (!::GetWindowPlacement(hwnd, &wp)) return;
  const double scala = ::GetDpiForWindow(hwnd) / 96.0;
  const RECT& r = wp.rcNormalPosition;
  const DWORD v[5] = {static_cast<DWORD>(static_cast<int>(r.left / scala)), static_cast<DWORD>(static_cast<int>(r.top / scala)),
                      static_cast<DWORD>((r.right - r.left) / scala), static_cast<DWORD>((r.bottom - r.top) / scala),
                      static_cast<DWORD>(::IsZoomed(hwnd) ? 1 : 0)};
  const wchar_t* nomi[5] = {L"X", L"Y", L"W", L"H", L"Ingrandita"};
  HKEY k;
  if (::RegCreateKeyExW(HKEY_CURRENT_USER, kChiave, 0, nullptr, 0, KEY_WRITE, nullptr, &k, nullptr) != ERROR_SUCCESS) return;
  for (int i = 0; i < 5; i++) ::RegSetValueExW(k, nomi[i], 0, REG_DWORD, reinterpret_cast<const BYTE*>(&v[i]), sizeof(DWORD));
  ::RegCloseKey(k);
}

}  // namespace finestra
