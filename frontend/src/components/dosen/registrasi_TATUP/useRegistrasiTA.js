import { useState, useEffect, useCallback, useRef } from 'react';
import { getFaculties, getStudyPrograms, getAllSidangRegistrations } from '../../../service/api';
import { normalizeRegistration, isEmptyDraft } from './registrasiTAHelpers';

const extractList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const useRegistrasiTA = () => {
  const [registrations, setRegistrations] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [studyPrograms, setStudyPrograms] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isLoadingProdi, setIsLoadingProdi] = useState(true);
  const [errorData, setErrorData] = useState(null);
  const [errorProdi, setErrorProdi] = useState(null);
  const [errorFaculties, setErrorFaculties] = useState(null);

  const mountedRef = useRef(true);
  const facultiesRef = useRef([]);
  const masterReqIdRef = useRef(0);
  const regReqIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchMasterData = useCallback(async () => {
    const reqId = ++masterReqIdRef.current;
    setIsLoadingProdi(true);
    setErrorProdi(null);
    setErrorFaculties(null);

    const [facResult, prodiResult] = await Promise.allSettled([
      getFaculties(),
      getStudyPrograms(),
    ]);

    if (!mountedRef.current || reqId !== masterReqIdRef.current) return;

    if (facResult.status === 'fulfilled') {
      const facList = extractList(facResult.value);
      facultiesRef.current = facList;
      setFaculties(facList);
    } else {
      facultiesRef.current = [];
      setFaculties([]);
      setErrorFaculties('Gagal memuat data fakultas untuk diagram.');
    }

    if (prodiResult.status === 'fulfilled') {
      setStudyPrograms(extractList(prodiResult.value));
    } else {
      setStudyPrograms([]);
      setErrorProdi('Gagal memuat program studi.');
    }

    setIsLoadingProdi(false);
  }, []);

  useEffect(() => {
    fetchMasterData();
  }, [fetchMasterData]);

  const fetchRegistrations = useCallback(async (currentFaculties) => {
    const reqId = ++regReqIdRef.current;
    setIsLoadingData(true);
    setErrorData(null);

    try {
      const response = await getAllSidangRegistrations({ limit: 'all', pagination: 'false' });

      if (!mountedRef.current || reqId !== regReqIdRef.current) return;

      const rawList = extractList(response);
      const validList = rawList.filter((item) => !isEmptyDraft(item));
      const facultyMap = new Map(currentFaculties.map((f) => [f.id, f]));

      const normalized = validList
        .map((item) => normalizeRegistration(item, facultyMap))
        .filter(Boolean);

      setRegistrations(normalized);
    } catch {
      if (!mountedRef.current || reqId !== regReqIdRef.current) return;
      setErrorData('Gagal memuat data registrasi. Silakan coba lagi.');
      setRegistrations([]);
    } finally {
      if (mountedRef.current && reqId === regReqIdRef.current) {
        setIsLoadingData(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isLoadingProdi) return;
    fetchRegistrations(facultiesRef.current);
  }, [isLoadingProdi, fetchRegistrations]);

  const refetchRegistrations = useCallback(() => {
    fetchRegistrations(facultiesRef.current);
  }, [fetchRegistrations]);

  return {
    registrations,
    faculties,
    studyPrograms,
    isLoadingData,
    isLoadingProdi,
    errorData,
    errorProdi,
    errorFaculties,
    refetchRegistrations,
    refetchMasterData: fetchMasterData,
  };
};

export default useRegistrasiTA;