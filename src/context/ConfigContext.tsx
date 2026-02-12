import {createContext, useContext, useEffect, useState} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type SquareConfig = {
    applicationId: string,
    accessToken: string,
    locationId: string,
}

type ConfigContextType = {
    squareConfig: SquareConfig,
    setSquareConfig: (config: SquareConfig) => void,
    isLoadingSquare: boolean;
}

const defaultConfig: SquareConfig = {
    applicationId: '',
    accessToken: '',
    locationId: '',
}

const ConfigContext = createContext<ConfigContextType>({
    squareConfig: defaultConfig,
    setSquareConfig: async () => {},
    isLoadingSquare: true,
})

export const ConfigProvider = ({ children }: { children: React.ReactNode }) => {
    const [squareConfig, setSquareConfig] = useState<SquareConfig>(defaultConfig);
    const [isLoadingSquare, setIsLoadingSquare] = useState(true);

    useEffect(() => {
        const loadConfig = async () => {
            try {
                const stored = await AsyncStorage.getItem('squareConfig');
                if (stored) {
                    setSquareConfig(JSON.parse(stored));
                }
            } catch (e) {
                console.error("Failed to load config", e);
            } finally {
                setIsLoadingSquare(false);
            }
        };
        loadConfig();
    }, [])

    const updateSquareConfig = async (newSquareConfig: SquareConfig) => {
        setSquareConfig(newSquareConfig);
        await AsyncStorage.setItem('squareConfig', JSON.stringify(newSquareConfig));
    };

    return (
        <ConfigContext.Provider value={{squareConfig, setSquareConfig, isLoadingSquare: isLoadingSquare}}>
            {children}
        </ConfigContext.Provider>
    );
};

export const useSquareConfig = () => useContext(ConfigContext);