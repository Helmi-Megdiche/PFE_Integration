import { Link } from 'expo-router';
import { Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Responsive scaling factors based on screen size
const scaleWidth = screenWidth / 375; // Base width: iPhone 12/13/14 (375)
const scaleHeight = screenHeight / 812; // Base height: iPhone 12/13/14 (812)
const scale = Math.min(scaleWidth, scaleHeight);

// Function to scale size responsively
const responsiveSize = (size: number) => Math.round(size * scale);

export default function SecondeWelcome() {
  return (
    <View style={Styles.container}>
      
      {/* Right Line Image - positioned at top right */}
      <View style={Styles.lineContainer}>
        <Image
          source={require('../../assets/images/lignerightSecondeWelcome.png')}
          style={Styles.lineImage}
        />
      </View>
      
      {/* Left Line Image - positioned at top left */}
      <View style={Styles.leftLineContainer}>
        <Image
          source={require('../../assets/images/ligneleftSecondeWelcome.png')}
          style={Styles.leftLineImage}
        />
      </View>

      {/* Baby */}
      <View style={Styles.BabyContainer}>
        <Image
          source={require('../../assets/images/baby.png')}
          style={Styles.BabyImage}
        />
      </View>

      {/* Card Container */}
      <View style={Styles.cardContainer}>
        {/* Pink Card */}
        <View style={Styles.card}>
          {/* First line text */}
          <Text style={Styles.cardTextFirst} adjustsFontSizeToFit numberOfLines={1}>WELCOME</Text>
          {/* Second line text */}
          <Text style={Styles.cardTextSecond} adjustsFontSizeToFit numberOfLines={1}>TO GROWSAFE</Text>

          {/* Buttons Container INSIDE the card */}
          <View style={Styles.buttonsContainer}>
            {/* First Button - SE CONNECTER */}
            <TouchableOpacity style={Styles.firstButton}>
              <Link href="/(auth)/signin" asChild>
                <Text style={Styles.firstButtonText} adjustsFontSizeToFit numberOfLines={1}>SE CONNECTER</Text>
              </Link>
            </TouchableOpacity>

            {/* Second Button - CREER UN COMPTE */}
            <TouchableOpacity style={Styles.secondButton}>
              <Link href="/(auth)/signup" asChild>
                <Text style={Styles.secondButtonText} adjustsFontSizeToFit numberOfLines={1}>CREER UN COMPTE</Text>
              </Link>
            </TouchableOpacity>
          </View>
        </View>
      </View>

    </View>
  );
};

const Styles = StyleSheet.create({
  container:{
    flex:1,
    justifyContent:"center",
    alignItems:"center",
    backgroundColor:"#ECE378",
    paddingHorizontal: responsiveSize(18.75), // screenWidth * 0.05
  },

  // Right Line Container - positioned at top right
  lineContainer: {
    position: 'absolute',
    top: responsiveSize(-20),
    left: 30,
    right: 100,
    zIndex: 0, // Under the baby
    alignItems: 'flex-end',
    paddingRight: responsiveSize(40),
  },

  lineImage: {
    width: responsiveSize(350), // 40% of base width (375)
    height: responsiveSize(487.2), // screenHeight * 0.6 of base height (812)
    resizeMode: 'contain',
  },

  // Left Line Container - positioned at top left
  leftLineContainer: {
    position: 'absolute',
    top: responsiveSize(-20),
    left: 180,
    zIndex: 0, // Under the baby
    alignItems: 'flex-start',
    paddingLeft: responsiveSize(10),
  },

  leftLineImage: {
    width: responsiveSize(350), // Same size as right line
    height: responsiveSize(487.2), // Same height as right line
    resizeMode: 'contain',
    transform: [{ scaleX: -1 }], // Optional: mirror if needed for left version
  },

  BabyContainer:{
    zIndex: 1,
    marginBottom: responsiveSize(64.96), // screenHeight * 0.08 of base height (812)
  },

  BabyImage:{
    top: responsiveSize(-65.9), // screenHeight * -0.1 of base height (812)
    width: Math.min(responsiveSize(318.75), 390), // Math.min(screenWidth * 0.85, 390)
    height: Math.min(responsiveSize(487.2), 480), // Math.min(screenHeight * 0.6, 480)
    resizeMode:"contain",
  },

  // Card Container
  cardContainer: {
    position: 'absolute',
    bottom: responsiveSize(81.2), // screenHeight * 0.1 of base height (812)
    width: '90%',
    alignItems: 'center',
  },

  // Pink Card
  card: {
    backgroundColor: '#E04381',
    borderRadius: responsiveSize(20),
    paddingVertical: responsiveSize(24.36), // screenHeight * 0.03 of base height (812)
    paddingHorizontal: responsiveSize(18.75), // screenWidth * 0.05 of base width (375)
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: responsiveSize(4) },
    shadowOpacity: 0.3,
    shadowRadius: responsiveSize(6),
    elevation: 6,
  },

  cardTextFirst: {
    color: '#FFFFFF',
    fontFamily: 'Poppins',
    fontSize: responsiveSize(33.75), // screenWidth * 0.09 of base width (375)
    textAlign: 'center',
    marginBottom: responsiveSize(4.06), // screenHeight * 0.005 of base height (812)
    includeFontPadding: false,
  },

  cardTextSecond: {
    color: '#FFFFFF',
    fontFamily: 'Poppins',
    fontSize: responsiveSize(33.75), // screenWidth * 0.09 of base width (375)
    textAlign: 'center',
    marginBottom: responsiveSize(32.48), // screenHeight * 0.04 of base height (812)
    includeFontPadding: false,
  },

  // Buttons Container
  buttonsContainer: {
    width: '100%',
    alignItems: 'center',
    gap: responsiveSize(16.24), // screenHeight * 0.02 of base height (812)
  },

  // First Button
  firstButton: {
    backgroundColor: '#ECE378',
    borderRadius: responsiveSize(30),
    paddingVertical: responsiveSize(16.24), // screenHeight * 0.02 of base height (812)
    paddingHorizontal: responsiveSize(37.5), // screenWidth * 0.1 of base width (375)
    width: '80%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: responsiveSize(4) },
    shadowOpacity: 0.2,
    shadowRadius: responsiveSize(4),
    elevation: 4,
  },

  firstButtonText: {
    color: '#E04381',
    fontFamily: 'Poppins',
    fontSize: responsiveSize(16.875), // screenWidth * 0.045 of base width (375)
    fontWeight: 'bold',
    textAlign: 'center',
  },

  // Second Button
  secondButton: {
    backgroundColor: 'transparent',
    borderRadius: responsiveSize(30),
    paddingVertical: responsiveSize(16.24), // screenHeight * 0.02 of base height (812)
    paddingHorizontal: responsiveSize(37.5), // screenWidth * 0.1 of base width (375)
    width: '80%',
    alignItems: 'center',
    borderWidth: responsiveSize(2),
    borderColor: '#ECE378',
  },

  secondButtonText: {
    color: '#ECE378',
    fontFamily: 'Poppins',
    fontSize: responsiveSize(11.25), // screenWidth * 0.030 of base width (375)
    fontWeight: 'bold',
    textAlign: 'center',
  },
});