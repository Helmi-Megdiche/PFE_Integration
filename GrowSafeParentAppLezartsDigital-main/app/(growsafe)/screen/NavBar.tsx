import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSession } from "@/context/ctx";
import { useState, useEffect } from 'react';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function NavBar({ navigation }) {
  const { session } = useSession();
  const [userData, setUserData] = useState(null);
  const [profileImageUri, setProfileImageUri] = useState(null);
  
  const currentDate = new Date();
  const formattedDate = currentDate.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Load user data from session
  useEffect(() => {
    if (session?.parent) {
      const parentData = session.parent;
      
      // Map backend data
      const mappedData = {
        idp: parentData.idp,
        nom: parentData.nom || "",
        prenom: parentData.prenom || "",
        phoneNumber: parentData.phoneNumber || "",
        email: parentData.email || "",
        image: parentData.image || null
      };
      
      setUserData(mappedData);
      
      // Set profile image if exists
      if (parentData.image) {
        // If image is a filename, construct the full URL
        // If it's a base64 string or URL, use it directly
        if (typeof parentData.image === 'string') {
          if (parentData.image.startsWith('data:image')) {
            // Base64 image
            setProfileImageUri(parentData.image);
          } else if (parentData.image.includes('http')) {
            // Full URL
            setProfileImageUri(parentData.image);
          } else {
            // Local filename - construct URL assuming backend serves from /uploads
            // Replace with your actual backend URL
            const baseUrl = 'http://192.168.1.101:5008'; // Your backend URL
            setProfileImageUri(`${baseUrl}/uploads/${parentData.image}`);
          }
        }
      }
    }
  }, [session]);

  // Determine which image source to use
  const getProfileImageSource = () => {
    if (profileImageUri) {
      return { uri: profileImageUri };
    }
    // Fallback to default image
    return require('../../../assets/images/ProfilePicture.png');
  };

  // Get display name - show both first name and last name if available
  const getDisplayName = () => {
    if (!userData) return "Utilisateur";
    
    if (userData.prenom && userData.nom) {
      // Show both first name and last name
      return `${userData.prenom} ${userData.nom}`;
    } else if (userData.prenom) {
      // Show only first name if available
      return userData.prenom;
    } else if (userData.nom) {
      // Show only last name if available
      return userData.nom;
    } else if (userData.email) {
      // Show email username as fallback
      return userData.email.split('@')[0];
    }
    
    return "Utilisateur";
  };

  return (
    <View style={Styles.navbarContainer}>
      {/* Gradient Background using LinearGradient */}
      <LinearGradient
        colors={['rgba(255, 215, 0, 0.7)', 'rgba(255, 69, 0, 0.7)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={Styles.gradientBackground}
      />
      
      {/* Navbar Content */}
      <View style={Styles.navbarContent}>
        {/* Left side: Profile picture */}
        <View style={Styles.leftSection}>
          <View style={Styles.profileContainer}>
            <Image
              source={getProfileImageSource()}
              style={Styles.profilePicture}
            />
            <View style={Styles.profileTextContainer}>
              <Text style={Styles.dateText}>{formattedDate}</Text>
              <Text style={Styles.nameText}>{getDisplayName()}</Text>
            </View>
          </View>
        </View>

        {/* Right side: Notification button */}
        <Link href="./Notification" asChild>
          <TouchableOpacity 
            style={Styles.notificationButton}
          >
            <Ionicons name="notifications-outline" size={28} color="#000" />
            <View style={Styles.notificationBadge}>
              <Text style={Styles.badgeText}>3</Text>
            </View>
          </TouchableOpacity>
        </Link>
      </View>
    </View>
  );
};

const Styles = StyleSheet.create({
  navbarContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: screenHeight * 0.09,
    minHeight: 70,
    marginTop: screenHeight * 0.0001,
    position: 'relative',
    overflow: 'hidden',
    paddingTop: 30,
  },
  gradientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  navbarContent: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: screenWidth * 0.04,
    paddingVertical: screenHeight * 0.001,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  profilePicture: {
    width: Math.min(screenWidth * 0.12, 55),
    height: Math.min(screenWidth * 0.12, 55),
    borderRadius: Math.min(screenWidth * 0.12, 55) / 2,
    marginRight: screenWidth * 0.035,
    borderWidth: 2,
    borderColor: '#F0F0F0',
  },
  profileTextContainer: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  dateText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: '#8B98B4',
    marginBottom: 2,
  },
  nameText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: 'bold',
    color: '#000000',
  },
  notificationButton: {
    position: 'relative',
    padding: 10,
    marginLeft: screenWidth * 0.02,
  },
  notificationBadge: {
    position: 'absolute',
    top: 20,
    right: 5,
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: Math.max(screenWidth * 0.022, 10),
    fontWeight: 'bold',
  },
});