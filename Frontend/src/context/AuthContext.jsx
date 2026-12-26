
import { createContext, useContext, useState } from "react";
import api from "../services/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {

    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem("shareplateUser");
        return savedUser ? JSON.parse(savedUser) : null;
    });

    const [loading, setLoading] = useState(false);

    // Login
    const login = async (email, password) => {
        setLoading(true);

        try {
            const response = await api.post("/auth/login", {
                email,
                password
            });

            const { token, user } = response.data;

            localStorage.setItem("shareplateToken", token);
            localStorage.setItem("shareplateUser", JSON.stringify(user));

            setUser(user);

            return user;

        } finally {
            setLoading(false);
        }
    };

    // Register
    const register = async (userData) => {
        const response = await api.post("/auth/register", userData);
        return response.data;
    };

    // Logout
    const logout = () => {
        localStorage.removeItem("shareplateToken");
        localStorage.removeItem("shareplateUser");
        setUser(null);
    };

    const updateProfile = (profile) => {
        if (!user) return;

        const profileFields = {
            name: profile.name,
            phone: profile.phone,
            area: profile.area
        };
        const updatedUser = { ...user, ...profileFields };
        localStorage.setItem("shareplateUser", JSON.stringify(updatedUser));
        setUser(updatedUser);
    };

    return (
        <AuthContext.Provider value={{
            user,
            loading,
            login,
            register,
            logout,
            updateProfile
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
