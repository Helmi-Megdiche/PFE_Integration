import { Link } from 'expo-router';
import { Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function WelcomePage() {
  return (
    <View style={Styles.container}>
      
      {/* Big circle */}
      <View style={Styles.BigCercleContainer}>
        <Image
          source={require('../../assets/images/bigCercleWelcomePage.png')}
          style={Styles.BigCercle}
        />
      </View>

      {/* Small logo */}
      <View style={Styles.FirstLogo}>
        <Image
          source={require('../../assets/images/SecondeLogo.png')}
          style={Styles.SmallLogo}
        />
      </View>

      {/* Baby */}
      <View style={Styles.BabyContainer}>
        <Image
          source={require('../../assets/images/baby.png')}
          style={Styles.BabyImage}
        />
      </View>

      {/* TEXT */}
      <View style={Styles.TextContainer}>
        <Text style={Styles.WelcomeText}>WELCOME</Text>
        <Text style={Styles.GrowSafeText}>TO GROWSAFE</Text>

        <View style={Styles.SubLine}>
          <Text style={[Styles.SubText, Styles.firstLineText]}>Your child's</Text>

          <View style={Styles.TriangleWrapper}>
            <Image
              source={require('../../assets/images/TriangleWelcomePage.png')}
              style={Styles.Triangle}
            />
            <Text style={Styles.SafetyText}>safety</Text>
          </View>
        </View>

        <Text style={[Styles.SubText, Styles.secondLineText]}>is our priority</Text>

        {/* BUTTONS */}
        <View style={Styles.bottomContainer}>
          
          {/* SKIP - Changed to navigate to signin instead */}
          <TouchableOpacity style={Styles.buttonpage}>
            <Link href="/(auth)/signin" asChild>
              <Text style={Styles.buttonText}>SKIP</Text>
            </Link>
          </TouchableOpacity>

          {/* GET STARTED - Keep navigating to SecondeWelcome */}
          <TouchableOpacity style={Styles.Secondbuttonpage}>
              <View style={Styles.getStartedContent}>
            <Link href="/(auth)/SecondeWelcome" asChild>
                <Text style={Styles.SecondebuttonText}>GET STARTED</Text>
                  </Link>
                {/* Yellow circle with flesh icon on top */}
                <View style={Styles.iconContainer}>
                  <Image
                    source={require("../../assets/images/yellowCercle.png")}
                    style={Styles.yellowCircle}
                  />
                  <Image
                    source={require("../../assets/images/fleshButtonWelcome.png")}
                    style={Styles.fleshIcon}
                  />
                </View>
              </View>
          </TouchableOpacity>

        </View>
      </View>

      {/* Lines */}
      <View style={Styles.LineContainer}>
        <Image
          source={require('../../assets/images/lineOneWelcomePage.png')}
          style={Styles.LineImage}
        />
      </View>

      <View style={Styles.SecondLineContainer}>
        <Image
          source={require('../../assets/images/SecondeLigneWelcomePage.png')}
          style={Styles.LineImage}
        />
      </View>

      {/* Small circle */}
      <View style={Styles.BottomSmallCircleContainer}>
        <Image
          source={require('../../assets/images/bigCercleWelcomePage.png')}
          style={Styles.BottomSmallCircle}
        />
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
    paddingHorizontal: screenWidth * 0.05, // Responsive padding
  },

  BigCercleContainer:{
    position:"absolute",
    top: screenHeight * -0.35, // Responsive top position
    left: screenWidth * -0.08, // Responsive left position
  },

  BigCercle:{
    width: Math.max(screenWidth * 2, 800), // Scale based on screen width
    height: Math.max(screenWidth * 2, 800),
    resizeMode:"contain",
  },

  FirstLogo:{
    position:"absolute",
    top: screenHeight * 0.08, // 8% of screen height
    alignSelf: "center", // Center horizontally
  },

  SmallLogo:{
    width: screenWidth * 0.28, // 28% of screen width
    height: screenWidth * 0.28,
    resizeMode:"contain",
  },

  BabyContainer:{
    zIndex:1,
    marginBottom: screenHeight * 0.08, // 5% of screen height
  },

  BabyImage:{
    top: screenHeight * -0.05, // -5% of screen height
    width: Math.min(screenWidth * 0.85, 320), // Responsive width
    height: Math.min(screenHeight * 0.6, 400), // Responsive height
    resizeMode:"contain",
  },

  TextContainer:{
    position:"absolute",
    marginTop: screenHeight * 0.5, // 50% of screen height
    alignSelf: "flex-start", // Center horizontally
    zIndex:10,
    marginLeft:screenWidth*0.05,
  },

  WelcomeText:{
    color:"#E04381",
    fontFamily:"Poppins-Bold",
    fontSize: screenWidth * 0.12, // Responsive font size
    lineHeight: screenWidth * 0.14,
    textAlign: "left", // Center text
  },

  GrowSafeText:{
    color:"#E04381",
    fontFamily:"Poppins-Bold",
    fontSize: screenWidth * 0.12,
    lineHeight: screenWidth * 0.14,
    marginBottom: screenHeight * 0.01, // 1% of screen height
    textAlign: "center", // Center text
  },

  SubLine:{
    flexDirection:"row",
    alignItems:"center",
    justifyContent: "flex-start", // Align to left
    flexWrap: "wrap", // Allow wrapping on small screens
    marginLeft: 0, // Reset margin
  },

  SubText:{
    color:"#000",
    fontFamily:"Poppins",
    fontSize: screenWidth * 0.065, // Responsive font size
    lineHeight: screenWidth * 0.075,
    textAlign: "left",
  },

  // New styles for aligning both lines
  firstLineText: {
    marginLeft: 0, // No left margin for first line
  },

  secondLineText: {
    marginLeft: 0, // No left margin for second line - they will align
    marginTop: screenHeight * 0.005, // Small space between lines
  },

  TriangleWrapper:{
    position:"relative",
    marginLeft: screenWidth * 0.03, // Responsive margin between "Your child's" and triangle
  },

  Triangle:{
    width: screenWidth * 0.3, // 30% of screen width
    height: screenWidth * 0.1, // 10% of screen width
    resizeMode:"contain",
  },

  SafetyText:{
    position:"absolute",
    top: "20%", // Percentage based positioning
    left: "15%",
    color:"#FFF",
    fontFamily:"Poppins",
    fontSize: screenWidth * 0.055, // Responsive font size
  },

  LineContainer:{
    position:"absolute",
    bottom: screenHeight * 0.15, // 15% from bottom
    right: screenWidth * -0.18, // -10% from right
  },

  SecondLineContainer:{
    position:"absolute",
    bottom: screenHeight * -0.1, // -5% from bottom
    left: screenWidth * -0.1, // -10% from left
  },

  LineImage:{
    width: screenWidth * 0.3, // 50% of screen width
    height: screenWidth * 0.6, // 60% of screen width
    resizeMode:"contain",
  },

  BottomSmallCircleContainer:{
    position:"absolute",
    bottom: screenHeight * -0.02, // -2% from bottom
    right: screenWidth * -0.02, // -2% from right
  },

  BottomSmallCircle:{
    width: screenWidth * 0.2, // 20% of screen width
    height: screenWidth * 0.2,
    resizeMode:"contain",
  },

  bottomContainer:{
    marginTop: screenHeight * 0.03, // 3% of screen height
    flexDirection:"row",
    alignItems:"center",
    justifyContent: "center", // Center buttons
    gap: screenWidth * 0.06, // Responsive gap
    flexWrap: "wrap", // Allow wrapping on small screens
  },

  buttonpage:{
    backgroundColor:"#ECE378",
    padding: screenWidth * 0.04, // Responsive padding
    borderRadius: 60,
    minWidth: screenWidth * 0.25, // Minimum width
    alignItems:"center",
    shadowColor:"#000",
    shadowOffset:{ width:0, height:4 },
    shadowOpacity:0.4,
    shadowRadius:6,
    elevation:6,
  },

  buttonText:{
    color:"#6FA3D9",
    fontSize: screenWidth * 0.03, // Responsive font size
    fontWeight:"bold",
    textTransform:"uppercase",
  },

  Secondbuttonpage:{
    backgroundColor:"transparent",
    paddingVertical: screenWidth * 0.035,
    paddingHorizontal: screenWidth * 0.1,
    borderRadius:60,
    borderWidth:1,
    borderColor:"#6FA3D9",
  },

  getStartedContent:{
    flexDirection:"row",
    alignItems:"center",
    gap: screenWidth * 0.02, // Responsive gap
  },

  SecondebuttonText:{
    color:"#EF7E56",
    fontSize: screenWidth * 0.032, // Responsive font size
    fontFamily:"Poppins-Bold",
    textTransform:"uppercase",
  },

  // New styles for the icon container with yellow circle and flesh icon
  iconContainer: {
    position: 'relative',
    width: screenWidth * 0.05,
    height: screenWidth * 0.05,
    justifyContent: 'center',
    alignItems: 'center',
  },

  yellowCircle: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
    position: 'absolute',
  },

  fleshIcon: {
    width: screenWidth * 0.025,
    height: screenWidth * 0.025,
    resizeMode: 'contain',
    position: 'absolute',
  },
});