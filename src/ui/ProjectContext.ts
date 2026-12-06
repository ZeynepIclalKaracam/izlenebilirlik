import { createContext, useContext } from 'react';

/**
 * Proje sekmeleri (Gereksinimler/Testler/Matris/Rapor) aktif proje kimliğini buradan okur.
 * Sekme rotaları üst rotadaki [projectId] parametresini görmediği için kimlik düzen (layout) tarafından sağlanır.
 */
export const ProjectIdContext = createContext<number | null>(null);

export function useProjectId(): number {
  const id = useContext(ProjectIdContext);
  if (id === null) throw new Error('ProjectIdContext bulunamadı');
  return id;
}
