import { useAuth } from '@/provider/auth-context';
import React from 'react'
import { Navigate, Outlet } from 'react-router';
import background from "../../components/images/block4.jpg";

type Props = {}

const AuthLayout = () => {
  const {isAuthenticated, isLoading} = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" />;
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center"
      style={{ backgroundImage: `url(${background})` }}
    >
      <Outlet />
    </div>
  );
};

export default AuthLayout;