import { useTranslation } from "react-i18next";
import Spinner from "../templates/Spinner";

export const LoadingFallback = () => {
  const { t } = useTranslation();
  return (
    <div className='flex justify-center items-center min-h-[100vh] w-full'>
      <Spinner text={t('common.loading')} type='large' />
    </div>
  );
};